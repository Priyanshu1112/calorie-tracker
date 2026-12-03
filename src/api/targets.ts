import { supabase } from './client';
import type { Database } from '../types/db';

export type Target = Database['public']['Tables']['targets']['Row'];

// Latest target whose date_from is on or before `date` (user-local YYYY-MM-DD).
export async function currentTarget(date: string) {
  return supabase
    .from('targets')
    .select('*')
    .lte('date_from', date)
    .is('deleted_at', null)
    .order('date_from', { ascending: false })
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle<Target>();
}
