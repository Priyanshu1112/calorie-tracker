import { supabase } from './client';
import type { Database } from '../types/db';

export type Profile = Database['public']['Tables']['profiles']['Row'];
export type ProfileInput = Omit<Database['public']['Tables']['profiles']['Insert'], 'user_id'>;

export async function getProfile() {
  return supabase.from('profiles').select('*').maybeSingle<Profile>();
}

// user_id defaults to auth.uid() in the database and RLS pins it to the caller.
export async function upsertProfile(p: ProfileInput) {
  return supabase.from('profiles').upsert(p, { onConflict: 'user_id' }).select().single();
}

export async function touchActive(userId: string) {
  return supabase
    .from('profiles')
    .update({ last_active_at: new Date().toISOString(), inactivity_notice_at: null })
    .eq('user_id', userId);
}

// Records consent for the current legal text version. consent_at is an instant, not a day.
export async function saveConsent(userId: string, version: string) {
  return supabase
    .from('profiles')
    .update({ consent_version: version, consent_at: new Date().toISOString() })
    .eq('user_id', userId);
}
