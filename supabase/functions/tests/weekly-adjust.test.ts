import { assertEquals } from 'jsr:@std/assert@1';
import { handler } from '../weekly-adjust/handler.ts';
import type { Deps } from '../weekly-adjust/handler.ts';
import type { SupabaseClient } from '../_shared/supabase.ts';

type Row = Record<string, unknown>;

// Minimal chainable fake of the supabase-js query builder (filters are ignored; tables hold the answer).
function fakeClient(opts: { userId: string | null; tables: Record<string, Row[]>; inserted?: Row[] }): SupabaseClient {
  const builder = (table: string) => {
    const state = { insert: null as Row | null };
    const rows = () => opts.tables[table] ?? [];
    const b = {
      select: () => b,
      eq: () => b,
      is: () => b,
      gte: () => b,
      lt: () => b,
      lte: () => b,
      order: () => b,
      limit: () => b,
      insert: (row: Row) => {
        state.insert = row;
        return b;
      },
      maybeSingle: () => Promise.resolve({ data: rows()[0] ?? null, error: null }),
      single: () => {
        const saved = { id: 'new-id', ...(state.insert ?? {}) };
        opts.inserted?.push({ table, ...saved });
        return Promise.resolve({ data: saved, error: null });
      },
      then: (resolve: (v: { data: Row[]; error: null }) => unknown) => resolve({ data: rows(), error: null }),
    };
    return b;
  };
  return {
    auth: { getUser: () => Promise.resolve({ data: { user: opts.userId ? { id: opts.userId } : null }, error: null }) },
    from: builder,
  } as unknown as SupabaseClient;
}

const profile = {
  dob: '2000-06-01',
  sex: 'male',
  height_cm: 180,
  activity: 'moderate',
  goal: 'gain',
  physique_goal: 'general',
  waist_cm: null,
  safety_flags: [],
  timezone: 'Asia/Kolkata',
};

function deps(userId: string | null, tables: Record<string, Row[]>, inserted: Row[] = []): Deps {
  return {
    userClient: () => fakeClient({ userId, tables }),
    adminClient: () => fakeClient({ userId, tables, inserted }),
    now: () => new Date('2025-06-18T06:00:00Z'), // a Wednesday; week starts 2025-06-16
  };
}

const post = () => new Request('http://x/weekly-adjust', { method: 'POST', body: '{"ignored":true}' });

Deno.test('weekly-adjust: 401 without a user', async () => {
  const res = await handler(post(), deps(null, {}));
  assertEquals(res.status, 401);
  assertEquals((await res.json()).error, 'UNAUTHENTICATED');
});

Deno.test('weekly-adjust: second call in the same week returns the stored row without inserting', async () => {
  const stored = { id: 'adj-1', week_start: '2025-06-16', status: 'pending', reason: 'GAIN_SLOW' };
  const inserted: Row[] = [];
  const res = await handler(post(), deps('u1', { profiles: [profile], adjustments: [stored] }, inserted));
  assertEquals(res.status, 200);
  assertEquals((await res.json()).id, 'adj-1');
  assertEquals(inserted.length, 0);
});

Deno.test('weekly-adjust: hidden target stores no_change SAFETY', async () => {
  const inserted: Row[] = [];
  const tables = {
    profiles: [profile],
    adjustments: [],
    targets: [{ date_from: '2025-06-01', kcal: null, hidden: true }],
  };
  const res = await handler(post(), deps('u1', tables, inserted));
  assertEquals(res.status, 200);
  const row = await res.json();
  assertEquals(row.status, 'no_change');
  assertEquals(row.reason, 'SAFETY');
  assertEquals(row.new_kcal, null);
  assertEquals(row.week_start, '2025-06-16');
  assertEquals(inserted.length, 1);
});

Deno.test('weekly-adjust: no data yet stores no_change NOT_ENOUGH_DATA', async () => {
  const tables = {
    profiles: [profile],
    adjustments: [],
    targets: [{ date_from: '2025-06-01', kcal: 2800, hidden: false }],
  };
  const res = await handler(post(), deps('u1', tables));
  const row = await res.json();
  assertEquals(row.reason, 'NOT_ENOUGH_DATA');
  assertEquals(row.old_kcal, 2800);
});

Deno.test('weekly-adjust: pending row carries newMacros in inputs', async () => {
  // Gain goal, steady weight for two weeks on full intake -> target is raised.
  const days = (from: number, n: number) =>
    Array.from({ length: n }, (_, i) => `2025-06-${String(from + i).padStart(2, '0')}`);
  const tables = {
    profiles: [profile],
    adjustments: [],
    targets: [{ date_from: '2025-05-01', kcal: 2500, hidden: false }],
    food_logs: days(9, 7).map((date) => ({ date, kcal: 2500 })),
    day_status: days(9, 7).map((date) => ({ date, complete: true })),
    weights: days(3, 14).map((date) => ({ date, kg: 70 })),
  };
  const res = await handler(post(), deps('u1', tables));
  const row = await res.json();
  assertEquals(row.status, 'pending');
  assertEquals(typeof row.new_kcal, 'number');
  const m = row.inputs.newMacros;
  assertEquals(Object.keys(m).sort(), ['carbs_g', 'fat_g', 'protein_g']);
});
