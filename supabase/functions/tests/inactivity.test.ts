import { assertEquals } from 'jsr:@std/assert@1';
import { handler, yearsAgo } from '../inactivity/handler.ts';
import type { Deps, ResendConfig } from '../inactivity/handler.ts';
import { hashUserId } from '../delete-account/handler.ts';
import type { SupabaseClient } from '../_shared/supabase.ts';

type Row = Record<string, unknown>;

const NOW = new Date('2026-12-03T00:00:00.000Z');
const OLD = '2023-11-01T00:00:00.000Z'; // more than 3 years before NOW
const RECENT = '2026-06-01T00:00:00.000Z';
const HOURS = (h: number) => new Date(NOW.getTime() - h * 3600_000).toISOString();

interface World {
  profiles: Row[];
  deleted: string[];
  logged: Row[];
  mails: { to: string[]; subject: string; text: string }[];
}

function world(profiles: Row[]): World {
  return { profiles, deleted: [], logged: [], mails: [] };
}

// Applies is/lt filters for real so the tests exercise the handler's query logic, not just its wiring.
function fakeClient(w: World): SupabaseClient {
  const from = (table: string) => {
    const filters: Array<(r: Row) => boolean> = [];
    let patch: Row | null = null;
    const run = () => {
      if (table !== 'profiles') return { data: [], error: null };
      const hits = w.profiles.filter((r) => filters.every((fn) => fn(r)));
      if (patch) for (const r of hits) Object.assign(r, patch);
      return { data: patch ? [] : hits.map((r) => ({ ...r })), error: null };
    };
    const b = {
      select: () => b,
      update: (p: Row) => {
        patch = p;
        return b;
      },
      insert: (row: Row) => {
        if (table === 'deletion_log') w.logged.push(row);
        return Promise.resolve({ error: null });
      },
      is: (col: string, val: unknown) => {
        filters.push((r) => (r[col] ?? null) === val);
        return b;
      },
      lt: (col: string, val: string) => {
        filters.push((r) => typeof r[col] === 'string' && (r[col] as string) < val);
        return b;
      },
      eq: (col: string, val: unknown) => {
        filters.push((r) => r[col] === val);
        return b;
      },
      then: (ok: (v: unknown) => unknown) => Promise.resolve(run()).then(ok),
    };
    return b;
  };
  return {
    from,
    auth: {
      admin: {
        deleteUser: (id: string) => {
          w.deleted.push(id);
          return Promise.resolve({ error: null });
        },
        getUserById: (id: string) =>
          Promise.resolve({ data: { user: { id, email: `${id}@example.test` } }, error: null }),
      },
    },
  } as unknown as SupabaseClient;
}

const RESEND: ResendConfig = { apiKey: 're_test', from: 'Physique Coach <no-reply@example.test>' };

function deps(w: World, resend: ResendConfig | null = RESEND, secret = 's3cret'): Deps {
  return {
    adminClient: () => fakeClient(w),
    secret,
    resend,
    now: () => NOW,
    fetch: ((_url: string, init?: RequestInit) => {
      w.mails.push(JSON.parse(String(init?.body)));
      return Promise.resolve(new Response('{}', { status: 200 }));
    }) as typeof fetch,
  };
}

const post = (secret: string | null = 's3cret') =>
  new Request('http://x/inactivity', {
    method: 'POST',
    headers: secret ? { 'x-reminders-secret': secret } : {},
  });

const prof = (id: string, last: string, notice: string | null = null): Row => ({
  user_id: id,
  last_active_at: last,
  inactivity_notice_at: notice,
});

Deno.test('inactivity: wrong or missing secret -> 401, GET -> 405', async () => {
  const w = world([prof('u1', OLD)]);
  assertEquals((await handler(post('nope'), deps(w))).status, 401);
  assertEquals((await handler(post(null), deps(w))).status, 401);
  assertEquals((await handler(post(), deps(w, RESEND, ''))).status, 401);
  assertEquals((await handler(new Request('http://x/inactivity'), deps(w))).status, 405);
  assertEquals(w.mails, []);
  assertEquals(w.deleted, []);
});

Deno.test('inactivity: notice only for inactive users without a notice', async () => {
  const w = world([prof('inactive', OLD), prof('active', RECENT), prof('already', OLD, HOURS(1))]);
  const res = await handler(post(), deps(w));
  assertEquals(res.status, 200);
  assertEquals(await res.json(), { notified: 1, erased: 0, pending: 0 });
  assertEquals(w.mails.length, 1);
  assertEquals(w.mails[0]?.to, ['inactive@example.test']);
  assertEquals(w.mails[0]?.text.includes('48 hours'), true);
  assertEquals(
    w.profiles.find((p) => p.user_id === 'inactive')?.inactivity_notice_at,
    NOW.toISOString(),
  );
  assertEquals(w.profiles.find((p) => p.user_id === 'active')?.inactivity_notice_at, null);
  assertEquals(w.deleted, []);
});

Deno.test('inactivity: erase only after 48 h and only if still inactive', async () => {
  const w = world([
    prof('due', OLD, HOURS(49)),
    prof('too-soon', OLD, HOURS(47)),
    prof('came-back', RECENT, HOURS(100)), // opened the app after the notice
    prof('no-notice', OLD),
  ]);
  const res = await handler(post(), deps(w));
  assertEquals(res.status, 200);
  assertEquals(w.deleted, ['due']);
  assertEquals(w.logged, [{ user_hash: await hashUserId('due') }]);
  // Only the user without a notice gets mail; the user noticed 47 h ago is left alone.
  assertEquals(
    w.mails.map((m) => m.to[0]),
    ['no-notice@example.test'],
  );
});

Deno.test('inactivity: no RESEND key -> no mail and no notice set, erase still runs', async () => {
  const w = world([prof('inactive', OLD), prof('due', OLD, HOURS(60))]);
  const res = await handler(post(), deps(w, null));
  assertEquals(await res.json(), { notified: 0, erased: 1, pending: 1 });
  assertEquals(w.mails, []);
  assertEquals(w.profiles.find((p) => p.user_id === 'inactive')?.inactivity_notice_at, null);
  assertEquals(w.deleted, ['due']);
});

Deno.test('inactivity: failed email send leaves notice unset (retried next day)', async () => {
  const w = world([prof('inactive', OLD)]);
  const d = deps(w);
  d.fetch = (() => Promise.resolve(new Response('{}', { status: 500 }))) as typeof fetch;
  const res = await handler(post(), d);
  assertEquals(await res.json(), { notified: 0, erased: 0, pending: 1 });
  assertEquals(w.profiles[0]?.inactivity_notice_at, null);
});

Deno.test('yearsAgo: exactly 3 years before', () => {
  assertEquals(yearsAgo(NOW, 3).toISOString(), '2023-12-03T00:00:00.000Z');
});
