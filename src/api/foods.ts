import { supabase } from './client';
import type { Database } from '../types/db';

export type Food = Database['public']['Tables']['foods']['Row'];
export type UserFood = Database['public']['Tables']['user_foods']['Row'];
export type UserFoodInput = Omit<Database['public']['Tables']['user_foods']['Insert'], 'user_id'>;
export type UserFoodUpdate = Omit<Database['public']['Tables']['user_foods']['Update'], 'user_id'>;

// Ranking is applied by the database BEFORE the row limit: curated rows are fetched first, then
// USDA, then Open Food Facts, each tier ordered by name, until `limit` rows are collected.
// (PostgREST cannot order by ts_rank or a CASE, so one limited query per tier keeps the best
// matches from being cut off by a plain alphabetical LIMIT.) The diet filter (diet_tags contains
// the user's diet type) runs in the same query, so filtered-out rows never use up the limit.
// `prefixQuery` is a to_tsquery string from toPrefixQuery() in src/lib/foodSearch.ts.
export const SOURCE_TIERS = ['curated', 'usda', 'off'] as const;

export async function searchFoods(prefixQuery: string, dietType: string, limit = 25) {
  const rows: Food[] = [];
  for (const tier of SOURCE_TIERS) {
    const remaining = limit - rows.length;
    if (remaining <= 0) break;
    const res = await supabase
      .from('foods')
      .select('*')
      .textSearch('search', prefixQuery, { config: 'simple' })
      .contains('diet_tags', [dietType])
      .eq('source_type', tier)
      .order('name')
      .limit(remaining);
    if (res.error) return { data: null, error: res.error };
    rows.push(...(res.data as Food[]));
  }
  return { data: rows, error: null };
}

// `select('*')` includes `recipe_id`, which marks foods made by the recipe builder ("Recipe" badge).
// The user's own foods (always shown, whatever their diet tags). `words` come from searchWords(),
// so they hold only letters and digits and cannot break the PostgREST filter syntax.
export async function searchUserFoods(words: string[], limit = 25) {
  let q = supabase.from('user_foods').select('*').is('deleted_at', null);
  for (const w of words) q = q.ilike('name', `%${w}%`);
  return q.order('name').limit(limit);
}

/** Shared foods by id (Recent tab, applying a template). */
export async function getFoodsByIds(ids: string[]) {
  if (ids.length === 0) return { data: [] as Food[], error: null };
  return supabase.from('foods').select('*').in('id', ids);
}

/** The user's own foods by id (deleted ones are not returned). */
export async function getUserFoodsByIds(ids: string[]) {
  if (ids.length === 0) return { data: [] as UserFood[], error: null };
  return supabase.from('user_foods').select('*').in('id', ids).is('deleted_at', null);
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
