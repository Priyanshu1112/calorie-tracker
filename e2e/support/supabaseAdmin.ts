// TEST ONLY. Never import from src/. Uses the local service_role key.
import { createClient } from '@supabase/supabase-js';
import { test } from '@playwright/test';

export function adminClient() {
  const url = process.env.VITE_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    throw new Error('Missing VITE_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY');
  }
  return createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } });
}

export async function loginLink(email: string, redirectTo?: string): Promise<string> {
  const { data, error } = await adminClient().auth.admin.generateLink({
    type: 'magiclink',
    email,
    options: redirectTo ? { redirectTo } : undefined,
  });
  if (error) throw error;
  return data.properties.action_link;
}

/** Magic-link redirect on whatever origin Playwright's baseURL points at (no hardcoded port). */
export function callbackUrl(): string {
  const base = test.info().project.use.baseURL;
  if (!base) throw new Error('Playwright baseURL is not set');
  return `${base}/auth/callback`;
}
