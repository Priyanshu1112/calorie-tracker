// POST { confirm: "DELETE" } (signed in) -> deletes the auth user (all rows cascade) and logs a hash of the id.
import { json, preflight } from '../_shared/http.ts';
import type { SupabaseClient } from '../_shared/supabase.ts';

export interface Deps {
  userClient(req: Request): SupabaseClient;
  adminClient(): SupabaseClient;
}

// sha256 (FIPS 180-4) of the user id as lowercase hex; the log holds no personal data.
export async function hashUserId(id: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(id));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

async function confirmed(req: Request): Promise<boolean> {
  try {
    const body: unknown = await req.json();
    return (
      typeof body === 'object' &&
      body !== null &&
      (body as { confirm?: unknown }).confirm === 'DELETE'
    );
  } catch {
    return false;
  }
}

export async function handler(req: Request, deps: Deps): Promise<Response> {
  if (req.method === 'OPTIONS') return preflight();
  if (req.method !== 'POST') return json(405, { error: 'METHOD_NOT_ALLOWED' });

  const { data: auth } = await deps.userClient(req).auth.getUser();
  const userId = auth?.user?.id;
  if (!userId) return json(401, { error: 'UNAUTHENTICATED' });

  if (!(await confirmed(req))) return json(400, { error: 'CONFIRM_REQUIRED' });

  const admin = deps.adminClient();
  const { error: delErr } = await admin.auth.admin.deleteUser(userId);
  if (delErr) return json(500, { error: 'DELETE_FAILED' });

  // The account is already gone, so a logging failure must not look like a failed deletion.
  const { error: logErr } = await admin
    .from('deletion_log')
    .insert({ user_hash: await hashUserId(userId) });
  return json(200, { deleted: true, logged: !logErr });
}
