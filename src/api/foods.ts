import { supabase } from './client';
import type { Database } from '../types/db';

export type Food = Database['public']['Tables']['foods']['Row'];
export type UserFood = Database['public']['Tables']['user_foods']['Row'];
export type UserFoodInput = Omit<Database['public']['Tables']['user_foods']['Insert'], 'user_id'>;
export type UserFoodUpdate = Omit<Database['public']['Tables']['user_foods']['Update'], 'user_id'>;

// Full-text search on the generated `search` column ('simple' config, matches name and Hindi name).
// Curated rows first, then USDA, then others. PostgREST cannot order by ts_rank, so ties are by name.
// 'curated' < 'off' < 'usda' alphabetically, so USDA is moved ahead of 'off' after the query.
const SOURCE_ORDER: Record<string, number> = { curated: 0, usda: 1, off: 2 };

export async function searchFoods(query: string, limit = 25) {
  const res = await supabase
    .from('foods')
    .select('*')
    .textSearch('search', query, { type: 'websearch', config: 'simple' })
    .order('source_type')
    .order('name')
    .limit(limit);
  const rows = res.data as Food[] | null;
  if (rows) {
    rows.sort((a, b) => (SOURCE_ORDER[a.source_type] ?? 9) - (SOURCE_ORDER[b.source_type] ?? 9));
  }
  return res;
}

export async function listUserFoods() {
  return supabase.from('user_foods').select('*').is('deleted_at', null).order('name');
}

export async function addUserFood(f: UserFoodInput) {
  return supabase.from('user_foods').upsert(f, { onConflict: 'id' }).select().single();
}

export async function updateUserFood(id: string, f: UserFoodUpdate) {
  return supabase
    .from('user_foods')
    .update(f)
    .eq('id', id)
    .is('deleted_at', null)
    .select()
    .single();
}

export async function softDeleteUserFood(id: string) {
  return supabase.from('user_foods').update({ deleted_at: new Date().toISOString() }).eq('id', id);
}
