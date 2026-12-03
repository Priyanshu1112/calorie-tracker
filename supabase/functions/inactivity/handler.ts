// Cron-called daily with header x-reminders-secret (DPDP storage limitation).
// 1. Accounts unused for 3 years get one notice email. 2. 48 h later, if still unused, they are erased.
import { json, preflight } from '../_shared/http.ts';
import type { SupabaseClient } from '../_shared/supabase.ts';
import { hashUserId } from '../delete-account/handler.ts';

export const INACTIVE_YEARS = 3;
export const GRACE_HOURS = 48;

export const SUBJECT = 'Your Physique Coach account will be deleted in 48 hours';
export const BODY =
  'Your Physique Coach account will be deleted in 48 hours because it has not been used for 3 years. Open the app to keep it.';

export interface ResendConfig {
  apiKey: string;
  from: string;
}

export interface Deps {
  adminClient(): SupabaseClient;
  secret: string;
  /** null when RESEND_API_KEY is not set: nothing is sent and no notice is recorded. */
  resend: ResendConfig | null;
  fetch: typeof fetch;
  now(): Date;
}

/** now minus a number of calendar years (UTC), for the inactivity cutoff. */
export function yearsAgo(now: Date, years: number): Date {
  const d = new Date(now.getTime());
  d.setUTCFullYear(d.getUTCFullYear() - years);
  return d;
}

/** Resend HTTP API (POST https://api.resend.com/emails). True only on a 2xx answer. */
async function sendEmail(cfg: ResendConfig, f: typeof fetch, to: string): Promise<boolean> {
  try {
    const res = await f('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${cfg.apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: cfg.from, to: [to], subject: SUBJECT, text: BODY }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

async function erase(admin: SupabaseClient, userId: string): Promise<boolean> {
  const { error } = await admin.auth.admin.deleteUser(userId);
  if (error) return false;
  // The account is gone; a logging failure must not count as a failed erase (same as delete-account).
  await admin.from('deletion_log').insert({ user_hash: await hashUserId(userId) });
  return true;
}

export async function handler(req: Request, deps: Deps): Promise<Response> {
  if (req.method === 'OPTIONS') return preflight();
  if (req.method !== 'POST') return json(405, { error: 'METHOD_NOT_ALLOWED' });
  const given = req.headers.get('x-reminders-secret');
  if (!deps.secret || given !== deps.secret) return json(401, { error: 'UNAUTHORIZED' });

  const admin = deps.adminClient();
  const now = deps.now();
  const cutoff = yearsAgo(now, INACTIVE_YEARS).toISOString();
  const graceCutoff = new Date(now.getTime() - GRACE_HOURS * 3600_000).toISOString();

  // Erase first: users noticed in this very run are never old enough to be erased.
  const { data: due, error: dueErr } = await admin
    .from('profiles')
    .select('user_id')
    .lt('inactivity_notice_at', graceCutoff)
    .lt('last_active_at', cutoff);
  if (dueErr) return json(500, { error: 'READ_FAILED' });
  let erased = 0;
  for (const p of (due ?? []) as { user_id: string }[]) {
    if (await erase(admin, p.user_id)) erased += 1;
  }

  const { data: stale, error: staleErr } = await admin
    .from('profiles')
    .select('user_id')
    .lt('last_active_at', cutoff)
    .is('inactivity_notice_at', null);
  if (staleErr) return json(500, { error: 'READ_FAILED' });
  const candidates = (stale ?? []) as { user_id: string }[];

  if (!deps.resend) {
    // Author sets RESEND_API_KEY before public launch; until then only the count is logged.
    console.log(
      `inactivity: ${candidates.length} account(s) need a notice; RESEND_API_KEY not set, nothing sent`,
    );
    return json(200, { notified: 0, erased, pending: candidates.length });
  }

  let notified = 0;
  for (const p of candidates) {
    const { data } = await admin.auth.admin.getUserById(p.user_id);
    const email = data?.user?.email;
    if (!email) continue;
    if (!(await sendEmail(deps.resend, deps.fetch, email))) continue;
    // Only recorded after the email went out, so a failed send is retried tomorrow.
    await admin
      .from('profiles')
      .update({ inactivity_notice_at: now.toISOString() })
      .eq('user_id', p.user_id);
    notified += 1;
  }
  return json(200, { notified, erased, pending: candidates.length - notified });
}
