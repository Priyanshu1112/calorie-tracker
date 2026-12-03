import { supabase } from './client';
import type { Database } from '../types/db';

export type Exercise = Database['public']['Tables']['exercises']['Row'];

// Public catalogue (read-only for users).
export async function listExercises() {
  return supabase.from('exercises').select('*').order('name');
}
