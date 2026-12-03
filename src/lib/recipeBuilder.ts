// Pure helpers for the recipe builder screen. Nutrition itself comes from recipeNutrition()
// (src/lib/recipe.ts); this file only prepares its input and the row saved as a user food.
import type { FoodCandidate } from './foodSearch';
import { recipeNutrition, recipePortions } from './recipe';
import type { Macros, RecipeNutrition } from './recipe';
import type { Portion } from './units';

export interface DraftItem {
  id: string;
  food: FoodCandidate;
  qty: number;
  unit: string;
  grams: number;
}

/** user_foods.kcal_100g has a CHECK of <= 900 (pure fat is about 884). */
export const MAX_KCAL_100G = 900;
export const MAX_COOKED_WEIGHT_G = 20000;
export const MIN_SERVINGS = 1;
export const MAX_SERVINGS = 50;

const OIL_WORDS = /\b(oil|ghee|butter)\b/i;

/** True for names like "Mustard oil", "Ghee", "Butter, salted". */
export function isOilName(name: string): boolean {
  return OIL_WORDS.test(name);
}

export function hasOilItem(items: readonly DraftItem[]): boolean {
  return items.some((i) => isOilName(i.food.name));
}

const macrosOf = (f: FoodCandidate): Macros => ({
  kcal: f.per100.kcal,
  protein: f.per100.protein_g,
  fat: f.per100.fat_g,
  carbs: f.per100.carbs_g,
  fiber: f.fiber100 ?? 0,
});

/** Nutrition of the draft, or null while there are no ingredients or the inputs are invalid. */
export function draftNutrition(
  items: readonly DraftItem[],
  servings: number,
  cookedWeightG: number | null,
): RecipeNutrition | null {
  if (items.length === 0) return null;
  try {
    return recipeNutrition({
      items: items.map((i) => ({ grams: i.grams, per100: macrosOf(i.food) })),
      servings,
      cookedWeightG,
    });
  } catch {
    return null;
  }
}

const round1 = (n: number): number => Math.round(n * 10) / 10;

/** Nutrition of one ingredient row. */
export function itemNutrition(i: DraftItem): Macros {
  const f = i.grams / 100;
  const m = macrosOf(i.food);
  return {
    kcal: Math.round(m.kcal * f),
    protein: round1(m.protein * f),
    fat: round1(m.fat * f),
    carbs: round1(m.carbs * f),
    fiber: round1(m.fiber * f),
  };
}

/** Empty text means "not given" (null, valid). Otherwise a number in (0, MAX_COOKED_WEIGHT_G]. */
export function parseCookedWeight(text: string): { value: number | null; valid: boolean } {
  const t = text.trim();
  if (t === '') return { value: null, valid: true };
  const n = Number(t);
  if (!Number.isFinite(n) || n <= 0 || n > MAX_COOKED_WEIGHT_G)
    return { value: null, valid: false };
  return { value: n, valid: true };
}

export interface RecipeFoodRow {
  id: string;
  name: string;
  kcal_100g: number;
  protein_100g: number;
  fat_100g: number;
  carbs_100g: number;
  fiber_100g: number;
  portions: Portion[];
}

const round4 = (n: number): number => Math.round(n * 1e4) / 1e4;

/**
 * The user food saved with the recipe. Per-100 g values are derived from the per-serving values
 * and the serving weight, so logging "1 serving" gives exactly the per-serving numbers shown.
 */
export function recipeFoodRow(id: string, name: string, n: RecipeNutrition): RecipeFoodRow {
  const k = 100 / n.servingGrams;
  return {
    id,
    name: name.trim(),
    kcal_100g: round4(n.perServing.kcal * k),
    protein_100g: round4(n.perServing.protein * k),
    fat_100g: round4(n.perServing.fat * k),
    carbs_100g: round4(n.perServing.carbs * k),
    fiber_100g: round4(n.perServing.fiber * k),
    portions: recipePortions(n.servingGrams),
  };
}

export interface SaveState {
  canSave: boolean;
  /** A fixable problem worth telling the user about (besides the obviously missing parts). */
  problem: 'cooked_weight' | 'too_dense' | null;
}

export function saveState(args: {
  name: string;
  items: readonly DraftItem[];
  oilAnswered: boolean;
  cookedWeightValid: boolean;
  nutrition: RecipeNutrition | null;
}): SaveState {
  const { name, items, oilAnswered, cookedWeightValid, nutrition } = args;
  if (!cookedWeightValid) return { canSave: false, problem: 'cooked_weight' };
  if (nutrition !== null && recipeFoodRow('x', 'x', nutrition).kcal_100g > MAX_KCAL_100G) {
    return { canSave: false, problem: 'too_dense' };
  }
  return {
    canSave: name.trim() !== '' && items.length > 0 && oilAnswered && nutrition !== null,
    problem: null,
  };
}
