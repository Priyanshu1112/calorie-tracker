import { supabase } from './client';
import type { Database } from '../types/db';

export type AnimeProfile = Database['public']['Tables']['anime_profiles']['Row'];
export type AnimeProfileInput = Omit<
  Database['public']['Tables']['anime_profiles']['Insert'],
  'user_id'
> & { user_id?: string };

export async function getAnimeProfile(userId: string) {
  return supabase
    .from('anime_profiles')
    .select('*')
    .eq('user_id', userId)
    .is('deleted_at', null)
    .maybeSingle();
}

/** Upserts by id; callers give new rows a crypto.randomUUID() id. */
export async function saveAnimeProfile(row: AnimeProfileInput) {
  return supabase.from('anime_profiles').upsert(row, { onConflict: 'id' }).select().single();
}
