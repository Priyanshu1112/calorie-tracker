import { supabase } from './client';
import type { Database } from '../types/db';

export type Measurement = Database['public']['Tables']['measurements']['Row'];
export type MeasurementInput = Omit<
  Database['public']['Tables']['measurements']['Insert'],
  'user_id'
>;

export async function listMeasurements(fromDate: string, toDate: string) {
  return supabase
    .from('measurements')
    .select('*')
    .gte('date', fromDate)
    .lte('date', toDate)
    .is('deleted_at', null)
    .order('date');
}

export async function upsertMeasurement(m: MeasurementInput) {
  return supabase.from('measurements').upsert(m, { onConflict: 'id' }).select().single();
}

export async function softDeleteMeasurement(id: string) {
  return supabase
    .from('measurements')
    .update({ deleted_at: new Date().toISOString() })
    .eq('id', id);
}
