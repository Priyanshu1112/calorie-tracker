import { assertEquals, assert } from 'jsr:@std/assert@1';
import { handler } from '../targets/handler.ts';
import type { Deps } from '../targets/handler.ts';
import type { SupabaseClient } from '../_shared/supabase.ts';

type Row = Record<string, unknown>;

// Minimal chainable fake of the supabase-js query builder (filters are ignored; tables hold the answer).
function fakeClient(opts: { userId: string | null; tables: Record<string, Row[]>; inserted?: Row[] }): SupabaseClient {
  const builder = (table: string) => {
    const state = { insert: null as Row | null };
    const b = {
      select: () => b,
      is: () => b,
      order: () => b,
      limit: () => b,
      insert: (row: Row) => {
        state.insert = row;
        return b;
      },
      maybeSingle: () => Promise.resolve({ data: (opts.tables[table] ?? [])[0] ?? null, error: null }),
      single: () => {
        const saved = { id: 'new-id', ...(state.insert ?? {}) };
        opts.inserted?.push({ table, ...saved });
        return Promise.resolve({ data: saved, error: null });
      },
    };
    return b;
  };
  return {
    auth: { getUser: () => Promise.resolve({ data: { user: opts.userId ? { id: opts.userId } : null }, error: null }) },
    from: builder,
  } as unknown as SupabaseClient;
}

const baseProfile = {
  dob: '2000-06-01',
  sex: 'male',
  height_cm: 180,
  activity: 'sedentary',
  goal: 'maintain',
  physique_goal: 'general',
  waist_cm: null,
  safety_flags: [],
  timezone: 'Asia/Kolkata',
};

function deps(userId: string | null, tables: Record<string, Row[]>, inserted: Row[] = []): Deps {
  return {
    userClient: () => fakeClient({ userId, tables }),
    adminClient: () => fakeClient({ userId, tables, inserted }),
    now: () => new Date('2025-06-15T06:00:00Z'), // user is 25 on this date
  };
}

const post = (body?: unknown) =>
  new Request('http://x/targets', { method: 'POST', body: body === undefined ? undefined : JSON.stringify(body) });

Deno.test('targets: 401 without a user', async () => {
  const res = await handler(post({}), deps(null, {}));
  assertEquals(res.status, 401);
  assertEquals((await res.json()).error, 'UNAUTHENTICATED');
});

Deno.test('targets: 404 NO_PROFILE', async () => {
  const res = await handler(post({}), deps('u1', { profiles: [] }));
  assertEquals(res.status, 404);
  assertEquals((await res.json()).error, 'NO_PROFILE');
});

Deno.test('targets: 400 NO_WEIGHT', async () => {
  const res = await handler(post({}), deps('u1', { profiles: [baseProfile], weights: [] }));
  assertEquals(res.status, 400);
  assertEquals((await res.json()).error, 'NO_WEIGHT');
});

Deno.test('targets: formula target is inserted as source formula', async () => {
  const inserted: Row[] = [];
  const res = await handler(post(), deps('u1', { profiles: [baseProfile], weights: [{ kg: 65 }] }, inserted));
  assertEquals(res.status, 200);
  const body = await res.json();
  assertEquals(body.target.source, 'formula');
  assertEquals(body.target.hidden, false);
  assertEquals(body.target.kcal, 1986); // BMR 1655 x 1.2 = 1986, maintain
  assertEquals(inserted[0]?.user_id, 'u1');
  assertEquals(inserted[0]?.date_from, '2025-06-15');
});

Deno.test('targets: override 900 is raised to the floor (BMR 1655)', async () => {
  const res = await handler(post({ overrideKcal: 900 }), deps('u1', { profiles: [baseProfile], weights: [{ kg: 65 }] }));
  assertEquals(res.status, 200);
  const body = await res.json();
  assertEquals(body.target.kcal, 1655);
  assertEquals(body.target.source, 'manual');
  assert(body.clampedBy.includes('FLOOR'));
});

Deno.test('targets: non-numeric override is 400', async () => {
  const res = await handler(post({ overrideKcal: 'abc' }), deps('u1', { profiles: [baseProfile], weights: [{ kg: 65 }] }));
  assertEquals(res.status, 400);
});

Deno.test('targets: safety-flagged user gets null numbers and hidden', async () => {
  const profile = { ...baseProfile, safety_flags: ['medical'] };
  const res = await handler(post({ overrideKcal: 2000 }), deps('u1', { profiles: [profile], weights: [{ kg: 65 }] }));
  assertEquals(res.status, 200);
  const { target } = await res.json();
  assertEquals(target.hidden, true);
  assertEquals([target.kcal, target.protein_g, target.fat_g, target.carbs_g], [null, null, null, null]);
});

Deno.test('targets: OPTIONS returns 204', async () => {
  const res = await handler(new Request('http://x/targets', { method: 'OPTIONS' }), deps(null, {}));
  assertEquals(res.status, 204);
});
