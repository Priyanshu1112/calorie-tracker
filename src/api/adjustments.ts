import { supabase } from './client';
import type { Database } from '../types/db';

export type Adjustment = Database['public']['Tables']['adjustments']['Row'];

export async function latestAdjustment() {
  return supabase
    .from('adjustments')
    .select('*')
    .is('deleted_at', null)
    .order('week_start', { ascending: false })
    .limit(1)
    .maybeSingle<Adjustment>();
}

// Accept or dismiss a pending adjustment; accepting creates an adaptive target in the database.
export async function respond(id: string, accept: boolean) {
  return supabase.rpc('respond_adjustment', { p_id: id, p_accept: accept });
}
