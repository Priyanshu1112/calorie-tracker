import { beforeEach, describe, expect, it, vi } from 'vitest';

interface Call {
  table: string;
  ops: [string, unknown[]][];
}
const calls: Call[] = [];
// result returned (in order) for each awaited query
let results: { data: unknown; error: unknown }[] = [];

vi.mock('../client', () => {
  const from = (table: string) => {
    const call: Call = { table, ops: [] };
    calls.push(call);
    const b: Record<string, unknown> = {};
    for (const op of [
      'select',
      'upsert',
      'update',
      'eq',
      'gte',
      'lte',
      'lt',
      'is',
      'in',
      'limit',
      'not',
      'order',
    ]) {
      b[op] = (...args: unknown[]) => {
        call.ops.push([op, args]);
        return b;
      };
    }
    b.single = () => b;
    b.maybeSingle = () => b;
    b.returns = () => b;
    b.then = (resolve: (v: unknown) => unknown) =>
      resolve(results.shift() ?? { data: null, error: null });
    return b;
  };
  return { supabase: { from } };
});

import { listExercises } from '../exercises';
import { getParq, saveParq } from '../parq';
import { endProgram, getActiveProgram, startProgram } from '../programs';
import { deleteSet, lastSetsForExercise, listSessions, saveSession, saveSet } from '../workouts';
import { listSuggestions, respondSuggestion, saveSuggestion } from '../trainingSuggestions';

const has = (c: Call, op: string, ...args: unknown[]) =>
  c.ops.some(([o, a]) => o === op && JSON.stringify(a) === JSON.stringify(args));

beforeEach(() => {
  calls.length = 0;
  results = [];
});

describe('training api', () => {
  it('reads filter deleted rows', async () => {
    await getParq('u');
    await getActiveProgram('u');
    await listSessions('u', '2026-12-01', '2026-12-31');
    await listSuggestions('u', '2026-12-07');
    for (const c of calls) expect(has(c, 'is', 'deleted_at', null)).toBe(true);
    expect(calls).toHaveLength(4);
  });

  it('listExercises reads the catalogue', async () => {
    await listExercises();
    expect(calls[0]?.table).toBe('exercises');
  });

  it('saves upsert by id', async () => {
    await saveParq({ id: 'p', answers: [false, false, false, false, false, false, false] });
    await saveSession({ id: 's', program_id: 'p', date: '2026-12-07', day_key: 'day_a' });
    await saveSet({ id: 'x', session_id: 's', exercise_id: 'squat', set_index: 1, reps: 5 });
    await saveSuggestion({ id: 'g', kind: 'deload', week_start: '2026-12-07' });
    expect(calls.map((c) => c.table)).toEqual([
      'parq_responses',
      'workout_sessions',
      'workout_sets',
      'training_suggestions',
    ]);
    for (const c of calls) {
      const up = c.ops.find(([o]) => o === 'upsert');
      expect(up?.[1][1]).toEqual({ onConflict: 'id' });
    }
  });

  it('startProgram deactivates the active program first, then inserts', async () => {
    const r = await startProgram('ppl_6', '2026-12-07');
    expect(r.error).toBeNull();
    expect(calls[0]?.ops[0]).toEqual(['update', [{ active: false }]]);
    expect(has(calls[0] as Call, 'eq', 'active', true)).toBe(true);
    const up = calls[1]?.ops.find(([o]) => o === 'upsert');
    expect(up?.[1][0]).toMatchObject({
      template_id: 'ppl_6',
      start_date: '2026-12-07',
      active: true,
    });
    expect((up?.[1][0] as { id: string }).id).toMatch(/^[0-9a-f-]{36}$/);
  });

  it('startProgram stops and returns the error when deactivating fails', async () => {
    results = [{ data: null, error: { message: 'boom' } }];
    const r = await startProgram('home_3', '2026-12-07');
    expect(r.error).toEqual({ message: 'boom' });
    expect(calls).toHaveLength(1);
  });

  it('endProgram sets active=false; deleteSet is a soft delete', async () => {
    await endProgram('p');
    await deleteSet('x');
    expect(calls[0]?.ops[0]).toEqual(['update', [{ active: false }]]);
    const upd = calls[1]?.ops[0];
    expect(upd?.[0]).toBe('update');
    expect(Object.keys((upd?.[1][0] as object) ?? {})).toEqual(['deleted_at']);
  });

  it('respondSuggestion sets status and responded_at', async () => {
    await respondSuggestion('g', 'accepted');
    const upd = calls[0]?.ops[0]?.[1][0] as { status: string; responded_at: string };
    expect(upd.status).toBe('accepted');
    expect(upd.responded_at).toBeTruthy();
  });

  it('lastSetsForExercise returns the latest finished session non-warm-up sets', async () => {
    const mk = (session_id: string, set_index: number) => ({
      id: `${session_id}-${set_index}`,
      session_id,
      set_index,
    });
    results = [
      { data: [mk('old', 1), mk('new', 2), mk('new', 1)], error: null },
      { data: { id: 'new' }, error: null },
    ];
    const r = await lastSetsForExercise('u', 'squat', '2026-12-01');
    expect(r.data?.map((s) => s.id)).toEqual(['new-1', 'new-2']);
    const c0 = calls[0] as Call;
    expect(has(c0, 'eq', 'warmup', false)).toBe(true);
    const c1 = calls[1] as Call;
    expect(has(c1, 'lt', 'date', '2026-12-01')).toBe(true);
    expect(has(c1, 'not', 'finished_at', 'is', null)).toBe(true);
    expect(has(c1, 'in', 'id', ['old', 'new'])).toBe(true);
  });

  it('lastSetsForExercise returns [] when nothing found and passes errors through', async () => {
    results = [{ data: [], error: null }];
    expect((await lastSetsForExercise('u', 'squat', '2026-12-01')).data).toEqual([]);
    results = [{ data: null, error: { message: 'x' } }];
    expect((await lastSetsForExercise('u', 'squat', '2026-12-01')).error).toEqual({ message: 'x' });
    results = [
      { data: [{ id: 'a', session_id: 'old', set_index: 1 }], error: null },
      { data: null, error: null },
    ];
    expect((await lastSetsForExercise('u', 'squat', '2026-12-01')).data).toEqual([]);
  });
});
