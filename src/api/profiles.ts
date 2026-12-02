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
    .update({ last_active_at: new Date().toISOString() })
    .eq('user_id', userId);
}
