import { supabase } from './client';
import type { Database, Json } from '../types/db';

export type Recipe = Database['public']['Tables']['recipes']['Row'];
export type RecipeItem = Database['public']['Tables']['recipe_items']['Row'];

export interface SaveRecipeInput {
  recipe: {
    id: string;
    name: string;
    servings: number;
    cooked_weight_g: number | null;
    oil_answered: boolean;
  };
  items: {
    id: string;
    food_id: string | null;
    user_food_id: string | null;
    qty: number;
    unit: string;
    grams: number;
  }[];
  food: {
    id: string;
    name: string;
    kcal_100g: number;
    protein_100g: number;
    fat_100g: number;
    carbs_100g: number;
    fiber_100g: number | null;
    portions: { unit: string; grams: number }[];
  };
}

export async function listRecipes() {
  return supabase.from('recipes').select('*').is('deleted_at', null).order('name');
}

export async function listRecipeItems(recipeId: string) {
  return supabase
    .from('recipe_items')
    .select('*')
    .eq('recipe_id', recipeId)
    .is('deleted_at', null)
    .order('created_at');
}

export async function saveRecipe(input: SaveRecipeInput) {
  return supabase.rpc('save_recipe', { p: input as unknown as Json });
}

export async function softDeleteRecipe(id: string) {
  return supabase.from('recipes').update({ deleted_at: new Date().toISOString() }).eq('id', id);
}
