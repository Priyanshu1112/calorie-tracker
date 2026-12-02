// Recipe nutrition. Plain arithmetic: total = sum(grams / 100 x per-100 g value);
// per-100 g = total / final weight x 100 (cooked weight if given, else sum of ingredient grams).

import type { Portion } from './units.ts';

export interface Macros {
  kcal: number;
  protein: number;
  fat: number;
  carbs: number;
  fiber: number;
}

export interface RecipeItemInput {
  grams: number;
  per100: Macros;
}

export interface RecipeNutrition {
  total: Macros;
  perServing: Macros;
  per100g: Macros;
  servingGrams: number;
}

const round1 = (n: number): number => Math.round(n * 10) / 10;

const roundMacros = (m: Macros): Macros => ({
  kcal: Math.round(m.kcal),
  protein: round1(m.protein),
  fat: round1(m.fat),
  carbs: round1(m.carbs),
  fiber: round1(m.fiber),
});

const scale = (m: Macros, f: number): Macros => ({
  kcal: m.kcal * f,
  protein: m.protein * f,
  fat: m.fat * f,
  carbs: m.carbs * f,
  fiber: m.fiber * f,
});

export function recipeNutrition(args: {
  items: readonly RecipeItemInput[];
  servings: number;
  cookedWeightG: number | null;
}): RecipeNutrition {
  const { items, servings, cookedWeightG } = args;
  if (!Number.isFinite(servings) || servings <= 0) throw new Error('servings must be > 0');
  if (cookedWeightG !== null && !(cookedWeightG > 0)) throw new Error('cooked weight must be > 0');
  let total: Macros = { kcal: 0, protein: 0, fat: 0, carbs: 0, fiber: 0 };
  let sumGrams = 0;
  for (const it of items) {
    if (!Number.isFinite(it.grams) || it.grams <= 0) throw new Error('item grams must be > 0');
    const f = it.grams / 100;
    total = {
      kcal: total.kcal + it.per100.kcal * f,
      protein: total.protein + it.per100.protein * f,
      fat: total.fat + it.per100.fat * f,
      carbs: total.carbs + it.per100.carbs * f,
      fiber: total.fiber + it.per100.fiber * f,
    };
    sumGrams += it.grams;
  }
  const finalWeight = cookedWeightG ?? sumGrams;
  if (!(finalWeight > 0)) throw new Error('recipe has no weight');
  return {
    total: roundMacros(total),
    perServing: roundMacros(scale(total, 1 / servings)),
    per100g: roundMacros(scale(total, 100 / finalWeight)),
    servingGrams: finalWeight / servings,
  };
}

export function recipePortions(servingGrams: number): Portion[] {
  return [{ unit: 'serving', grams: servingGrams }];
}
