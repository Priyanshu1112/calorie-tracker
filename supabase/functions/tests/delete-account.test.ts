import { assertEquals } from 'jsr:@std/assert@1';
import { handler, hashUserId } from '../delete-account/handler.ts';
import type { Deps } from '../delete-account/handler.ts';
import { handler as exportHandler, EXPORT_TABLES } from '../export-data/handler.ts';
import type { Deps as ExportDeps } from '../export-data/handler.ts';
import type { SupabaseClient } from '../_shared/supabase.ts';

interface Calls {
  deleted: string[];
  logged: Record<string, unknown>[];
}

function fake(
  userId: string | null,
  calls: Calls,
  opts: { deleteError?: boolean; logError?: boolean } = {},
): Deps {
  const client = {
    auth: {
      getUser: () =>
        Promise.resolve({ data: { user: userId ? { id: userId } : null }, error: null }),
      admin: {
        deleteUser: (id: string) => {
          calls.deleted.push(id);
          return Promise.resolve({ error: opts.deleteError ? { message: 'boom' } : null });
        },
      },
    },
    from: (table: string) => ({
      insert: (row: Record<string, unknown>) => {
        if (table === 'deletion_log') calls.logged.push(row);
        return Promise.resolve({ error: opts.logError ? { message: 'boom' } : null });
      },
    }),
  } as unknown as SupabaseClient;
  return { userClient: () => client, adminClient: () => client };
}

const post = (body?: unknown) =>
  new Request('http://x/delete-account', {
    method: 'POST',
    body: body === undefined ? undefined : JSON.stringify(body),
  });
const fresh = (): Calls => ({ deleted: [], logged: [] });

Deno.test('delete-account: 401 without a user', async () => {
  const calls = fresh();
  const res = await handler(post({ confirm: 'DELETE' }), fake(null, calls));
  assertEquals(res.status, 401);
  assertEquals(calls.deleted, []);
});

Deno.test(
  'delete-account: missing, wrong or unreadable confirm -> 400 and nothing deleted',
  async () => {
    for (const body of [undefined, {}, { confirm: 'delete' }, { confirm: true }, 'DELETE']) {
      const calls = fresh();
      const res = await handler(post(body), fake('u1', calls));
      assertEquals(res.status, 400);
      assertEquals(calls.deleted, []);
      assertEquals(calls.logged, []);
    }
  },
);

Deno.test('delete-account: 405 for GET', async () => {
  const res = await handler(new Request('http://x/delete-account'), fake('u1', fresh()));
  assertEquals(res.status, 405);
});

Deno.test('delete-account: deletes the user and logs only the sha256 hash', async () => {
  const calls = fresh();
  const res = await handler(post({ confirm: 'DELETE' }), fake('user-123', calls));
  assertEquals(res.status, 200);
  assertEquals(await res.json(), { deleted: true, logged: true });
  assertEquals(calls.deleted, ['user-123']);
  assertEquals(calls.logged, [{ user_hash: await hashUserId('user-123') }]);
});

Deno.test('hashUserId: known sha256 of "abc"', async () => {
  assertEquals(
    await hashUserId('abc'),
    'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
  );
});

Deno.test('delete-account: 500 when deleting fails, and nothing is logged', async () => {
  const calls = fresh();
  const res = await handler(post({ confirm: 'DELETE' }), fake('u1', calls, { deleteError: true }));
  assertEquals(res.status, 500);
  assertEquals(calls.logged, []);
});

Deno.test('delete-account: a log failure after deletion still returns 200', async () => {
  const res = await handler(post({ confirm: 'DELETE' }), fake('u1', fresh(), { logError: true }));
  assertEquals(res.status, 200);
  assertEquals(await res.json(), { deleted: true, logged: false });
});

// ---- export-data ----

function exportDeps(
  userId: string | null,
  rowsByTable: Record<string, unknown[]>,
  failTable?: string,
  eqCalls: [string, string, unknown][] = [],
  dishes: unknown = [],
  follows: unknown = [],
  postedDiets: unknown = {},
): ExportDeps {
  const client = {
    auth: {
      getUser: () =>
        Promise.resolve({ data: { user: userId ? { id: userId } : null }, error: null }),
    },
    rpc: (name: string) =>
      Promise.resolve(
        name === 'export_my_community_dishes' && failTable !== 'community_dishes'
          ? { data: dishes, error: null }
          : name === 'export_my_follows' && failTable !== 'follows'
            ? { data: follows, error: null }
            : name === 'export_my_posted_diets' && failTable !== 'posted_diets'
              ? { data: postedDiets, error: null }
              : { data: null, error: { message: 'boom' } },
      ),
    from: (table: string) => {
      const b = {
        select: () => b,
        eq: (col: string, val: unknown) => {
          eqCalls.push([table, col, val]);
          return b;
        },
        order: () => b,
        range: (from: number, to: number) =>
          Promise.resolve(
            table === failTable
              ? { data: null, error: { message: 'boom' } }
              : { data: (rowsByTable[table] ?? []).slice(from, to + 1), error: null },
          ),
      };
      return b;
    },
  } as unknown as SupabaseClient;
  return { userClient: () => client, now: () => new Date('2026-01-02T03:04:05Z') };
}

Deno.test('export-data: 401 without a user', async () => {
  const res = await exportHandler(
    new Request('http://x/export-data', { method: 'POST' }),
    exportDeps(null, {}),
  );
  assertEquals(res.status, 401);
});

Deno.test('export-data: returns every table, paging past 1000 rows', async () => {
  const many = Array.from({ length: 1500 }, (_, i) => ({ id: i }));
  const res = await exportHandler(
    new Request('http://x/export-data', { method: 'POST' }),
    exportDeps('u1', { food_logs: many, weights: [{ id: 'w', kg: 70 }] }),
  );
  assertEquals(res.status, 200);
  const body = await res.json();
  assertEquals(body.exported_at, '2026-01-02T03:04:05.000Z');
  assertEquals(Object.keys(body.tables), [
    ...EXPORT_TABLES.map(([t]) => t),
    'community_dishes',
    'follows',
    'posted_diets',
    'posted_diet_items',
    'posted_diet_ratings',
    'posted_diet_comments',
  ]);
  assertEquals(body.tables.food_logs.length, 1500);
  assertEquals(body.tables.weights, [{ id: 'w', kg: 70 }]);
  assertEquals(body.tables.profiles, []);
  // T-61b: the meal plan tables are exported (and removed with the account by on delete cascade).
  assertEquals(body.tables.meal_plans, []);
  assertEquals(body.tables.meal_plan_items, []);
});

Deno.test(
  'export-data: community tables are filtered to the caller; own dishes come from the RPC',
  async () => {
    const eqCalls: [string, string, unknown][] = [];
    const res = await exportHandler(
      new Request('http://x/export-data', { method: 'POST' }),
      exportDeps('u1', {}, undefined, eqCalls, [{ id: 'd1', items: [] }]),
    );
    assertEquals(res.status, 200);
    const body = await res.json();
    assertEquals(body.tables.community_dishes, [{ id: 'd1', items: [] }]);
    for (const t of [
      'public_profiles',
      'community_ratings',
      'community_comments',
      'community_reports',
      'community_uses',
    ]) {
      assertEquals(t in body.tables, true);
    }
    // every table that defines an owner column is filtered by it, with the caller's id
    const owned = EXPORT_TABLES.filter(([, , o]) => o).map(([t, , o]) => [t, o, 'u1']);
    assertEquals(eqCalls.length > 0, true);
    assertEquals(
      owned.every((e) => eqCalls.some((c) => c[0] === e[0] && c[1] === e[1] && c[2] === 'u1')),
      true,
    );
    assertEquals(
      eqCalls.every((c) => c[2] === 'u1'),
      true,
    );
    assertEquals(
      ['public_profiles', 'community_comments', 'community_uses'].every((t) =>
        owned.some((o) => o[0] === t),
      ),
      true,
    );
  },
);

Deno.test(
  'export-data: follows come from the export_my_follows RPC; 500 when it fails',
  async () => {
    const edges = [{ direction: 'following', followee_id: 'x', created_at: 't' }];
    const ok = await exportHandler(
      new Request('http://x/export-data', { method: 'POST' }),
      exportDeps('u1', {}, undefined, [], [], edges),
    );
    assertEquals(ok.status, 200);
    assertEquals((await ok.json()).tables.follows, edges);
    const bad = await exportHandler(
      new Request('http://x/export-data', { method: 'POST' }),
      exportDeps('u1', {}, 'follows'),
    );
    assertEquals(bad.status, 500);
  },
);

Deno.test(
  'export-data: posted diets come from export_my_posted_diets; 500 when it fails',
  async () => {
    const payload = {
      posted_diets: [{ id: 'p1' }],
      posted_diet_items: [{ id: 'i1' }],
      posted_diet_ratings: [{ id: 'r1' }],
      posted_diet_comments: [{ id: 'c1' }],
    };
    const ok = await exportHandler(
      new Request('http://x/export-data', { method: 'POST' }),
      exportDeps('u1', {}, undefined, [], [], [], payload),
    );
    assertEquals(ok.status, 200);
    const tables = (await ok.json()).tables;
    assertEquals(tables.posted_diets, [{ id: 'p1' }]);
    assertEquals(tables.posted_diet_items, [{ id: 'i1' }]);
    assertEquals(tables.posted_diet_ratings, [{ id: 'r1' }]);
    assertEquals(tables.posted_diet_comments, [{ id: 'c1' }]);
    // community_reports is exported by its own table read (covers the new diet columns)
    assertEquals('community_reports' in tables, true);
    const bad = await exportHandler(
      new Request('http://x/export-data', { method: 'POST' }),
      exportDeps('u1', {}, 'posted_diets'),
    );
    assertEquals(bad.status, 500);
  },
);

Deno.test('export-data: 500 when the dishes RPC fails', async () => {
  const res = await exportHandler(
    new Request('http://x/export-data', { method: 'POST' }),
    exportDeps('u1', {}, 'community_dishes'),
  );
  assertEquals(res.status, 500);
});

Deno.test('export-data: 500 when a table cannot be read; 405 for GET', async () => {
  const res = await exportHandler(
    new Request('http://x/export-data', { method: 'POST' }),
    exportDeps('u1', {}, 'weights'),
  );
  assertEquals(res.status, 500);
  const get = await exportHandler(new Request('http://x/export-data'), exportDeps('u1', {}));
  assertEquals(get.status, 405);
});
