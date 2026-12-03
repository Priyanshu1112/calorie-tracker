import { supabase } from './client';

export interface ExportPayload {
  exported_at: string;
  tables: Record<string, Array<Record<string, unknown>>>;
}

// Every row the signed-in user owns, as JSON.
export async function exportMyData() {
  return supabase.functions.invoke<ExportPayload>('export-data', { body: {} });
}

// Permanently deletes the account and all its data; the function requires the literal confirm word.
export async function deleteMyAccount() {
  return supabase.functions.invoke<{ deleted: boolean }>('delete-account', {
    body: { confirm: 'DELETE' },
  });
}

// Local sign-out only: the server session is already gone with the user.
export async function signOutLocal() {
  return supabase.auth.signOut({ scope: 'local' });
}
