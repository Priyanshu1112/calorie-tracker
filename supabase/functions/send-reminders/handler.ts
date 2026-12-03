// Cron-called (every 15 min) with header x-reminders-secret. Sends one "log your food" push per user per local day.
import { localToday } from '../_shared/dates.ts';
import { json, preflight } from '../_shared/http.ts';
import type { SupabaseClient } from '../_shared/supabase.ts';

export const WINDOW_MINUTES = 15;

export const PAYLOAD = JSON.stringify({
  title: 'Physique Coach',
  body: "Time to log today's food",
  url: '/today',
});

export interface PushTarget {
  endpoint: string;
  keys: { p256dh: string; auth: string };
}

/** Sends one push; must reject with an object carrying `statusCode` when the push service refuses. */
export type Sender = (target: PushTarget, payload: string) => Promise<void>;

export interface Deps {
  adminClient(): SupabaseClient;
  send: Sender;
  secret: string;
  now(): Date;
}

interface Sub {
  id: string;
  user_id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
  remind_at: string;
  last_sent_on: string | null;
}

/** Minutes since local midnight in an IANA timezone (24 h clock). */
export function localMinutes(tz: string, now: Date): number {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: tz,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(now);
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value ?? '0');
  return get('hour') * 60 + get('minute');
}

/** 'HH:MM[:SS]' -> minutes since midnight. */
export function timeToMinutes(t: string): number {
  const [h = '0', m = '0'] = t.split(':');
  return Number(h) * 60 + Number(m);
}

/** True when remind_at <= local time < remind_at + 15 min (wrapping past midnight). */
export function inWindow(remindAt: string, local: number): boolean {
  return (local - timeToMinutes(remindAt) + 1440) % 1440 < WINDOW_MINUTES;
}

function statusOf(e: unknown): number | null {
  const s = typeof e === 'object' && e !== null ? (e as { statusCode?: unknown }).statusCode : null;
  return typeof s === 'number' ? s : null;
}

export async function handler(req: Request, deps: Deps): Promise<Response> {
  if (req.method === 'OPTIONS') return preflight();
  if (req.method !== 'POST') return json(405, { error: 'METHOD_NOT_ALLOWED' });
  const given = req.headers.get('x-reminders-secret');
  if (!deps.secret || given !== deps.secret) return json(401, { error: 'UNAUTHORIZED' });

  const admin = deps.adminClient();
  const { data: subs, error } = await admin
    .from('push_subscriptions')
    .select('id,user_id,endpoint,p256dh,auth,remind_at,last_sent_on')
    .is('deleted_at', null);
  if (error) return json(500, { error: 'READ_FAILED' });
  const rows = (subs ?? []) as Sub[];
  if (rows.length === 0) return json(200, { sent: 0, removed: 0 });

  const { data: profs, error: pErr } = await admin
    .from('profiles')
    .select('user_id,timezone')
    .in('user_id', [...new Set(rows.map((r) => r.user_id))]);
  if (pErr) return json(500, { error: 'READ_FAILED' });
  const tzOf = new Map((profs ?? []).map((p: { user_id: string; timezone: string }) => [p.user_id, p.timezone]));

  const now = deps.now();
  let sent = 0;
  let removed = 0;
  for (const sub of rows) {
    const tz = tzOf.get(sub.user_id);
    if (!tz) continue;
    let localDate: string;
    let minutes: number;
    try {
      localDate = localToday(tz, now);
      minutes = localMinutes(tz, now);
    } catch {
      continue; // unknown timezone: skip this user
    }
    if (!inWindow(sub.remind_at, minutes) || sub.last_sent_on === localDate) continue;

    const { data: logs, error: lErr } = await admin
      .from('food_logs')
      .select('id')
      .eq('user_id', sub.user_id)
      .eq('date', localDate)
      .is('deleted_at', null)
      .limit(1);
    if (lErr || (logs ?? []).length > 0) continue;

    try {
      await deps.send({ endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } }, PAYLOAD);
      await admin.from('push_subscriptions').update({ last_sent_on: localDate }).eq('id', sub.id);
      sent += 1;
    } catch (e) {
      const status = statusOf(e);
      if (status === 404 || status === 410) {
        await admin
          .from('push_subscriptions')
          .update({ deleted_at: now.toISOString() })
          .eq('id', sub.id);
        removed += 1;
      }
    }
  }
  return json(200, { sent, removed });
}
