import { supabase } from './client';
import type { Database } from '../types/db';

export type MealPlan = Database['public']['Tables']['meal_plans']['Row'];
export type MealPlanItem = Database['public']['Tables']['meal_plan_items']['Row'];
export type MealPlanInput = Omit<Database['public']['Tables']['meal_plans']['Insert'], 'user_id'>;
export type MealPlanItemInput = Omit<
  Database['public']['Tables']['meal_plan_items']['Insert'],
  'user_id'
>;

/** The live plan of a local week (`weekStart` = that week's Monday), or null. */
export async function getPlanForWeek(weekStart: string) {
  return supabase
    .from('meal_plans')
    .select('*')
    .eq('week_start', weekStart)
    .is('deleted_at', null)
    .maybeSingle<MealPlan>();
}

export async function listPlanItems(planId: string) {
  return supabase
    .from('meal_plan_items')
    .select('*')
    .eq('plan_id', planId)
    .is('deleted_at', null)
    .order('day_index')
    .order('created_at');
}

export async function softDeletePlan(id: string) {
  return supabase
    .from('meal_plans')
    .update({ deleted_at: new Date().toISOString() })
    .eq('id', id)
    .is('deleted_at', null);
}

/**
 * Saves a plan and its items (client-made ids, upsert by id, so a retry is safe). Regenerate: pass
 * `replaceId`; the old plan is soft-deleted first because only one live plan per week may exist.
 */
export async function savePlan(input: {
  plan: MealPlanInput;
  items: MealPlanItemInput[];
  replaceId?: string | null;
}): Promise<{ error: { message: string } | null }> {
  if (input.replaceId) {
    const old = await softDeletePlan(input.replaceId);
    if (old.error) return { error: old.error };
  }
  const plan = await supabase.from('meal_plans').upsert(input.plan, { onConflict: 'id' });
  if (plan.error) return { error: plan.error };
  const items = await supabase.from('meal_plan_items').upsert(input.items, { onConflict: 'id' });
  return { error: items.error };
}

export async function updatePlanItem(
  id: string,
  patch: Omit<MealPlanItemInput, 'id' | 'plan_id' | 'day_index'>,
) {
  return supabase.from('meal_plan_items').update(patch).eq('id', id).is('deleted_at', null);
}

/** Logged foods since `fromDate` (user-local day): what the plan is built from. */
export async function listLogsSince(fromDate: string) {
  return supabase
    .from('food_logs')
    .select('date, meal, kcal, food_id, user_food_id')
    .gte('date', fromDate)
    .is('deleted_at', null);
}

/** Every ingredient row of the user's recipes. */
export async function listAllRecipeItems() {
  return supabase
    .from('recipe_items')
    .select('recipe_id, food_id, user_food_id, grams')
    .is('deleted_at', null);
}
