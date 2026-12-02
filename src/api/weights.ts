import { supabase } from './client';
import type { Database } from '../types/db';

export type Weight = Database['public']['Tables']['weights']['Row'];

// Dates are user-local YYYY-MM-DD strings from src/lib/dates.ts.
export async function listWeights(fromDate: string, toDate: string) {
  return supabase
    .from('weights')
    .select('*')
    .gte('date', fromDate)
    .lte('date', toDate)
    .is('deleted_at', null)
    .order('date');
}

// One active weight per date: reuse the existing row's id so the upsert updates it.
export async function upsertWeight(date: string, kg: number) {
  const { data: found, error: findError } = await supabase
    .from('weights')
    .select('*')
    .eq('date', date)
    .is('deleted_at', null)
    .maybeSingle<Weight>();
  if (findError) return { data: null, error: findError };
  const id: string = found?.id ?? crypto.randomUUID();
  return supabase.from('weights').upsert({ id, date, kg }, { onConflict: 'id' }).select().single();
}

export async function softDeleteWeight(id: string) {
  return supabase.from('weights').update({ deleted_at: new Date().toISOString() }).eq('id', id);
}
