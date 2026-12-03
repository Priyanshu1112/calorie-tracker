import { supabase } from './client';
import type { Database } from '../types/db';

export type WorkoutSession = Database['public']['Tables']['workout_sessions']['Row'];
export type WorkoutSessionInput = Omit<
  Database['public']['Tables']['workout_sessions']['Insert'],
  'user_id'
> & { user_id?: string };
export type WorkoutSet = Database['public']['Tables']['workout_sets']['Row'];
export type WorkoutSetInput = Omit<
  Database['public']['Tables']['workout_sets']['Insert'],
  'user_id'
> & { user_id?: string };

export async function getSession(id: string) {
  return supabase
    .from('workout_sessions')
    .select('*')
    .eq('id', id)
    .is('deleted_at', null)
    .maybeSingle();
}

// Dates are user-local YYYY-MM-DD strings from src/lib/dates.ts.
export async function listSessions(userId: string, fromDate: string, toDate: string) {
  return supabase
    .from('workout_sessions')
    .select('*')
    .eq('user_id', userId)
    .gte('date', fromDate)
    .lte('date', toDate)
    .is('deleted_at', null)
    .order('date');
}

/** Upserts by id; callers give new rows a crypto.randomUUID() id. */
export async function saveSession(row: WorkoutSessionInput) {
  return supabase.from('workout_sessions').upsert(row, { onConflict: 'id' }).select().single();
}

/** Upserts by id; callers give new rows a crypto.randomUUID() id. */
export async function saveSet(row: WorkoutSetInput) {
  return supabase.from('workout_sets').upsert(row, { onConflict: 'id' }).select().single();
}

export async function deleteSet(id: string) {
  return supabase
    .from('workout_sets')
    .update({ deleted_at: new Date().toISOString() })
    .eq('id', id)
    .is('deleted_at', null);
}

// Non-warm-up sets of this exercise from the latest finished session before beforeDate.
export async function lastSetsForExercise(userId: string, exerciseId: string, beforeDate: string) {
  const { data: sets, error } = await supabase
    .from('workout_sets')
    .select('*')
    .eq('user_id', userId)
    .eq('exercise_id', exerciseId)
    .eq('warmup', false)
    .is('deleted_at', null)
    .returns<WorkoutSet[]>();
  if (error) return { data: null, error };
  const sessionIds = [...new Set((sets ?? []).map((s) => s.session_id))];
  if (sessionIds.length === 0) return { data: [] as WorkoutSet[], error: null };
  const { data: latest, error: sessionError } = await supabase
    .from('workout_sessions')
    .select('id')
    .in('id', sessionIds)
    .lt('date', beforeDate)
    .not('finished_at', 'is', null)
    .is('deleted_at', null)
    .order('date', { ascending: false })
    .limit(1)
    .maybeSingle<{ id: string }>();
  if (sessionError) return { data: null, error: sessionError };
  const data = (sets ?? [])
    .filter((s) => s.session_id === latest?.id)
    .sort((a, b) => a.set_index - b.set_index);
  return { data, error: null };
}

// Live (not soft-deleted) sets of one session, in logging order.
export async function listSetsForSession(sessionId: string) {
  return supabase
    .from('workout_sets')
    .select('*')
    .eq('session_id', sessionId)
    .is('deleted_at', null)
    .order('exercise_id')
    .order('set_index')
    .returns<WorkoutSet[]>();
}

// All of the user's sessions (small list); used for "next day" and last-session dates.
export async function listAllSessions(userId: string) {
  return supabase
    .from('workout_sessions')
    .select('*')
    .eq('user_id', userId)
    .is('deleted_at', null)
    .order('date')
    .order('created_at')
    .returns<WorkoutSession[]>();
}

// All of the user's live sets (small list); with the sessions this builds the exercise history.
export async function listAllSets(userId: string) {
  return supabase
    .from('workout_sets')
    .select('*')
    .eq('user_id', userId)
    .is('deleted_at', null)
    .order('set_index')
    .returns<WorkoutSet[]>();
}
