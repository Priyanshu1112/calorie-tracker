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
