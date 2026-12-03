import { supabase } from './client';
import type { Database } from '../types/db';

export type TrainingSuggestion = Database['public']['Tables']['training_suggestions']['Row'];
export type TrainingSuggestionInput = Omit<
  Database['public']['Tables']['training_suggestions']['Insert'],
  'user_id'
> & { user_id?: string };

export async function listSuggestions(userId: string, weekStart: string) {
  return supabase
    .from('training_suggestions')
    .select('*')
    .eq('user_id', userId)
    .eq('week_start', weekStart)
    .is('deleted_at', null)
    .order('created_at');
}

/** Upserts by id; callers give new rows a crypto.randomUUID() id. */
export async function saveSuggestion(row: TrainingSuggestionInput) {
  return supabase.from('training_suggestions').upsert(row, { onConflict: 'id' }).select().single();
}

// The user decides: a suggestion only changes status when they accept or dismiss it.
export async function respondSuggestion(id: string, status: 'accepted' | 'dismissed') {
  return supabase
    .from('training_suggestions')
    .update({ status, responded_at: new Date().toISOString() })
    .eq('id', id)
    .is('deleted_at', null)
    .select()
    .single();
}

// Accepted harder_variant / add_set suggestions since a week; the logger applies them to the slot.
export async function listAcceptedChanges(userId: string, fromWeek: string) {
  return supabase
    .from('training_suggestions')
    .select('*')
    .eq('user_id', userId)
    .eq('status', 'accepted')
    .in('kind', ['harder_variant', 'add_set'])
    .gte('week_start', fromWeek)
    .is('deleted_at', null)
    .order('created_at');
}
