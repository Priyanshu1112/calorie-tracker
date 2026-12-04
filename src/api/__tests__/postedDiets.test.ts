import { beforeEach, describe, expect, it, vi } from 'vitest';

interface Call {
  kind: 'from' | 'rpc';
  name: string;
  args?: unknown;
}
const calls: Call[] = [];

vi.mock('../client', () => {
  const from = (name: string) => {
    calls.push({ kind: 'from', name });
    const b: Record<string, unknown> = {};
    for (const op of ['select', 'eq', 'order', 'limit']) b[op] = () => b;
    b.maybeSingle = () => Promise.resolve({ data: null, error: null });
    b.then = (resolve: (v: unknown) => unknown) => resolve({ data: [], error: null });
    return b;
  };
  const rpc = (name: string, args: unknown) => {
    calls.push({ kind: 'rpc', name, args });
    return Promise.resolve({ data: null, error: null });
  };
  return { supabase: { from, rpc } };
});

import {
  copyDietToPlan,
  listPostedDietComments,
  listPostedDiets,
  parseDayIndexes,
  postedDietErrorCode,
  postedDietMessage,
  publishDiet,
  rateDiet,
  reportDiet,
  reportDietComment,
} from '../postedDiets';

beforeEach(() => {
  calls.length = 0;
});

describe('posted diets api', () => {
  it('reads diets only through the filtered views', async () => {
    await listPostedDiets();
    await listPostedDietComments('d1');
    expect(calls.map((c) => c.name)).toEqual([
      'posted_diets_public',
      'posted_diet_comments_public',
    ]);
  });

  it('publish sends ids and grams only; totals are never part of the payload type', async () => {
    await publishDiet({
      title: 'Lean week',
      for_sex: 'male',
      diet_type: 'veg',
      items: [{ day_index: 0, meal: 'lunch', food_id: 'f1', grams: 200 }],
    });
    const args = calls[0]!.args as { p: Record<string, unknown> };
    expect(calls[0]!.name).toBe('publish_diet');
    expect(Object.keys(args.p).sort()).toEqual(['diet_type', 'for_sex', 'items', 'title']);
    expect(Object.keys((args.p.items as object[])[0] as object).sort()).toEqual([
      'day_index',
      'food_id',
      'grams',
      'meal',
    ]);
  });

  it('maps the RPC argument names', async () => {
    await rateDiet('d1', 4);
    await reportDiet('d1', 'spam', 'note');
    await reportDietComment('c1', 'abuse');
    await copyDietToPlan('d1', '2026-12-07');
    expect(calls.map((c) => [c.name, c.args])).toEqual([
      ['rate_diet', { p_id: 'd1', p_useful: 4 }],
      ['report_item', { p_diet_id: 'd1', p_reason: 'spam', p_note: 'note' }],
      ['report_item', { p_diet_comment_id: 'c1', p_reason: 'abuse', p_note: undefined }],
      ['copy_diet_to_plan', { p_id: 'd1', p_week_start: '2026-12-07' }],
    ]);
  });
});

describe('error helpers', () => {
  it('finds the error code in a Postgres message', () => {
    expect(postedDietErrorCode('BELOW_FLOOR')).toBe('BELOW_FLOOR');
    expect(postedDietErrorCode('boom')).toBeNull();
    expect(postedDietErrorCode(undefined)).toBeNull();
  });
  it('gives plain messages and a generic fallback', () => {
    expect(postedDietMessage('OUT_OF_RANGE')).toBe(
      "This plan is outside your safe range, so you can't use it.",
    );
    expect(postedDietMessage('NO_TARGETS')).toBe('Set your targets first.');
    expect(postedDietMessage('weird')).toContain('Check internet');
  });
  it('parses failing day indexes from the error detail', () => {
    expect(parseDayIndexes('3,5')).toEqual([3, 5]);
    expect(parseDayIndexes('')).toEqual([]);
    expect(parseDayIndexes('9,x,2')).toEqual([2]);
  });
});
