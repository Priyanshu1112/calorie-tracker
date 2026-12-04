import { beforeEach, describe, expect, it, vi } from 'vitest';

interface Call {
  table: string;
  ops: [string, unknown[]][];
}
const calls: Call[] = [];
let results: { data: unknown; error: unknown }[] = [];

vi.mock('../client', () => {
  const from = (table: string) => {
    const call: Call = { table, ops: [] };
    calls.push(call);
    const b: Record<string, unknown> = {};
    for (const op of ['select', 'upsert', 'update', 'eq', 'gte', 'is', 'order']) {
      b[op] = (...args: unknown[]) => {
        call.ops.push([op, args]);
        return b;
      };
    }
    b.maybeSingle = () => b;
    b.then = (resolve: (v: unknown) => unknown) =>
      resolve(results.shift() ?? { data: null, error: null });
    return b;
  };
  return { supabase: { from } };
});

import { getPlanForWeek, savePlan, softDeletePlan } from '../mealPlans';

const plan = {
  id: 'p-new',
  week_start: '2026-12-07',
  target_kcal: 2000,
  target_protein_g: 120,
  target_fat_g: 60,
  target_carbs_g: 250,
  diet_type: 'veg',
};
const items = [
  {
    id: 'i-1',
    plan_id: 'p-new',
    day_index: 0,
    meal: 'lunch',
    user_food_id: 'uf-1',
    name_snapshot: 'Dal',
    qty: 1,
    unit: 'katori',
    grams: 150,
    kcal: 200,
    protein_g: 10,
    fat_g: 5,
    carbs_g: 30,
  },
];

beforeEach(() => {
  calls.length = 0;
  results = [];
});

describe('mealPlans api', () => {
  it('save sends both tables with the client ids (upsert on id)', async () => {
    const res = await savePlan({ plan, items });
    expect(res.error).toBeNull();
    expect(calls.map((c) => c.table)).toEqual(['meal_plans', 'meal_plan_items']);
    expect(calls[0]?.ops).toContainEqual(['upsert', [plan, { onConflict: 'id' }]]);
    expect(calls[1]?.ops).toContainEqual(['upsert', [items, { onConflict: 'id' }]]);
  });

  it('regenerate soft-deletes the old plan first, then inserts the new one', async () => {
    await savePlan({ plan, items, replaceId: 'p-old' });
    expect(calls.map((c) => c.table)).toEqual(['meal_plans', 'meal_plans', 'meal_plan_items']);
    const first = calls[0];
    expect(first?.ops[0]?.[0]).toBe('update');
    const patch = first?.ops[0]?.[1][0] as { deleted_at: string };
    expect(typeof patch.deleted_at).toBe('string');
    expect(first?.ops).toContainEqual(['eq', ['id', 'p-old']]);
    expect(calls[1]?.ops).toContainEqual(['upsert', [plan, { onConflict: 'id' }]]);
  });

  it('stops and reports the error when the old plan cannot be deleted', async () => {
    results = [{ data: null, error: { message: 'boom' } }];
    const res = await savePlan({ plan, items, replaceId: 'p-old' });
    expect(res.error?.message).toBe('boom');
    expect(calls).toHaveLength(1);
  });

  it('reads only live plans of the week', async () => {
    await getPlanForWeek('2026-12-07');
    await softDeletePlan('x');
    expect(calls[0]?.ops).toContainEqual(['eq', ['week_start', '2026-12-07']]);
    expect(calls[0]?.ops).toContainEqual(['is', ['deleted_at', null]]);
  });
});
