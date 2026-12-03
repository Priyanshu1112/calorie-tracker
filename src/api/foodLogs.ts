import { supabase } from './client';
import type { Database } from '../types/db';

export type FoodLog = Database['public']['Tables']['food_logs']['Row'];
export type FoodLogInput = Omit<Database['public']['Tables']['food_logs']['Insert'], 'user_id'>;
export type FoodLogUpdate = Omit<Database['public']['Tables']['food_logs']['Update'], 'user_id'>;

// `date` is the user-local day (YYYY-MM-DD) from src/lib/dates.ts.
export async function listFoodLogs(date: string) {
  return supabase
    .from('food_logs')
    .select('*')
    .eq('date', date)
    .is('deleted_at', null)
    .order('created_at');
}

export async function addFoodLog(l: FoodLogInput) {
  return supabase.from('food_logs').upsert(l, { onConflict: 'id' }).select().single();
}

export async function updateFoodLog(id: string, l: FoodLogUpdate) {
  return supabase.from('food_logs').update(l).eq('id', id).is('deleted_at', null).select().single();
}

export async function softDeleteFoodLog(id: string) {
  return supabase.from('food_logs').update({ deleted_at: new Date().toISOString() }).eq('id', id);
}

/** Batch insert (copy day, apply template). New ids make a retry safe: same ids upsert in place. */
export async function addFoodLogs(rows: FoodLogInput[]) {
  return supabase.from('food_logs').upsert(rows, { onConflict: 'id' });
}

/** Newest food logs (any day), used for the Recent tab; the caller picks the distinct foods. */
export async function listRecentLogs(limit = 300) {
  return supabase
    .from('food_logs')
    .select('*')
    .is('deleted_at', null)
    .order('created_at', { ascending: false })
    .limit(limit);
}

export type DayStatus = Database['public']['Tables']['day_status']['Row'];

export async function getDayStatus(date: string) {
  return supabase
    .from('day_status')
    .select('*')
    .eq('date', date)
    .is('deleted_at', null)
    .maybeSingle();
}

// day_status has a partial unique index (deleted_at is null), which upsert's ON CONFLICT cannot
// target, so this reads first and then updates or inserts.
export async function setDayComplete(date: string, complete: boolean) {
  const existing = await getDayStatus(date);
  if (existing.error) return { error: existing.error };
  const row = existing.data as DayStatus | null;
  if (row) {
    return supabase.from('day_status').update({ complete }).eq('id', row.id);
  }
  return supabase.from('day_status').insert({ id: crypto.randomUUID(), date, complete });
}
