import { assertEquals } from 'jsr:@std/assert@1';
import { handler, inWindow } from '../send-reminders/handler.ts';
import type { Deps, PushTarget } from '../send-reminders/handler.ts';
import type { SupabaseClient } from '../_shared/supabase.ts';

type Row = Record<string, unknown>;

interface Fixture {
  subs: Row[];
  logs: Row[];
  updates: Row[];
  sent: PushTarget[];
  sendError?: { statusCode: number };
}

// Chainable, awaitable fake of the supabase-js builder; filters are applied for the few shapes used.
function fakeClient(f: Fixture): SupabaseClient {
  const from = (table: string) => {
    let patch: Row | null = null;
    const filters: Array<(r: Row) => boolean> = [];
    const result = (): { data: Row[]; error: null } => {
      if (patch) return { data: [], error: null };
      const src =
        table === 'push_subscriptions'
          ? f.subs
          : table === 'food_logs'
            ? f.logs
            : [{ user_id: 'u1', timezone: 'Asia/Kolkata' }];
      return { data: src.filter((r) => filters.every((fn) => fn(r))), error: null };
    };
    const b = {
      select: () => b,
      is: () => b,
      in: () => b,
      limit: () => b,
      eq: (col: string, val: unknown) => {
        if (patch) f.updates.push({ table, patch, [col]: val });
        else filters.push((r) => r[col] === val);
        return b;
      },
      update: (p: Row) => {
        patch = p;
        return b;
      },
      then: (ok: (v: unknown) => unknown, bad?: (e: unknown) => unknown) =>
        Promise.resolve(result()).then(ok, bad),
    };
    return b;
  };
  return { from } as unknown as SupabaseClient;
}

// 2026-06-15 14:40 UTC = 20:10 IST (Asia/Kolkata, UTC+5:30), local date 2026-06-15.
const NOW = new Date('2026-06-15T14:40:00Z');
const sub = (over: Row = {}): Row => ({
  id: 's1',
  user_id: 'u1',
  endpoint: 'https://push.example/1',
  p256dh: 'k',
  auth: 'a',
  remind_at: '20:00:00',
  last_sent_on: null,
  ...over,
});
const fresh = (over: Partial<Fixture> = {}): Fixture => ({
  subs: [sub()],
  logs: [],
  updates: [],
  sent: [],
  ...over,
});

function run(f: Fixture, secret = 'good') {
  const deps: Deps = {
    adminClient: () => fakeClient(f),
    send: (t) => {
      f.sent.push(t);
      return f.sendError ? Promise.reject(f.sendError) : Promise.resolve();
    },
    secret: 'good',
    now: () => NOW,
  };
  return handler(
    new Request('http://x/send-reminders', { method: 'POST', headers: { 'x-reminders-secret': secret } }),
    deps,
  );
}

Deno.test('send-reminders: wrong secret -> 401, nothing sent', async () => {
  const f = fresh();
  const res = await run(f, 'bad');
  assertEquals(res.status, 401);
  assertEquals(f.sent.length, 0);
});

Deno.test('send-reminders: in window, no logs -> sent once and last_sent_on set', async () => {
  const f = fresh();
  const res = await run(f);
  assertEquals(res.status, 200);
  assertEquals(f.sent.length, 1);
  assertEquals(f.updates.length, 1);
  assertEquals((f.updates[0]?.patch as Row).last_sent_on, '2026-06-15');
});

Deno.test('send-reminders: already sent today -> not sent', async () => {
  const f = fresh({ subs: [sub({ last_sent_on: '2026-06-15' })] });
  await run(f);
  assertEquals(f.sent.length, 0);
});

Deno.test('send-reminders: food logged today -> not sent', async () => {
  const f = fresh({ logs: [{ id: 'l1', user_id: 'u1', date: '2026-06-15' }] });
  await run(f);
  assertEquals(f.sent.length, 0);
});

Deno.test('send-reminders: outside the window -> not sent', async () => {
  const f = fresh({ subs: [sub({ remind_at: '08:00:00' })] });
  await run(f);
  assertEquals(f.sent.length, 0);
});

Deno.test('send-reminders: 410 from push service -> subscription soft-deleted', async () => {
  const f = fresh({ sendError: { statusCode: 410 } });
  const res = await run(f);
  assertEquals(((await res.json()) as Row).removed, 1);
  assertEquals(typeof (f.updates[0]?.patch as Row).deleted_at, 'string');
  assertEquals(f.updates[0]?.id, 's1');
});

Deno.test('inWindow: boundaries and midnight wrap', () => {
  assertEquals(inWindow('20:00:00', 20 * 60), true);
  assertEquals(inWindow('20:00:00', 20 * 60 + 14), true);
  assertEquals(inWindow('20:00:00', 20 * 60 + 15), false);
  assertEquals(inWindow('20:00:00', 20 * 60 - 1), false);
  assertEquals(inWindow('23:55:00', 3), true);
});
