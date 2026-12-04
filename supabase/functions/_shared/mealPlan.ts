// Deterministic meal plan generator, swaps and grocery list. Pure: no randomness, no Date, no network.
// Constants and rules: fitness-science "Meal planner (T-61)" (confirmed by Author 2026-12-04).
// The plan only redistributes the user's OWN target; it never changes the target and reports misses instead.

import { nutritionFor } from './units.ts';
import type { Per100, Portion } from './units.ts';

export const PLAN_MEALS = ['breakfast', 'lunch', 'snacks', 'dinner'] as const;
export type Meal = (typeof PLAN_MEALS)[number];
export type DietType = 'veg' | 'egg' | 'nonveg' | 'jain';

export interface PlanFood {
  kind: 'food' | 'user_food' | 'recipe';
  id: string;
  name: string;
  per100: Per100;
  portions: Portion[];
  dietTags: string[] | null;
  meals: Meal[];
  ingredients?: { foodKey: string; name: string; gramsPer100: number }[];
}
export interface PlanTarget {
  kcal: number;
  protein_g: number;
  fat_g: number;
  carbs_g: number;
}
export interface PlanItem {
  foodKey: string;
  name: string;
  meal: Meal;
  grams: number;
  qty: number;
  unit: string;
  kcal: number;
  protein_g: number;
  fat_g: number;
  carbs_g: number;
}
export type PlanMiss = 'kcal' | 'protein' | 'fat' | 'carbs';
export interface DayPlan {
  items: PlanItem[];
  totals: PlanTarget;
  fits: boolean;
  misses: PlanMiss[];
}

// fitness-science: Meal planner (T-61): minimum logged days, equal-share default, fit tolerances.
const MIN_HISTORY_DAYS = 7;
const EQUAL_SHARE = 0.25;
const KCAL_TOL = 0.05;
const PROTEIN_MIN = 0.9;
const MACRO_TOL = 0.15;
const SWAP_PROTEIN_TOL_G = 5;
const FIRST_ITEM_SHARE = 0.6;

const round1 = (n: number): number => Math.round(n * 10) / 10;
const equalShares = (): Record<Meal, number> => ({
  breakfast: EQUAL_SHARE,
  lunch: EQUAL_SHARE,
  snacks: EQUAL_SHARE,
  dinner: EQUAL_SHARE,
});
const foodKeyOf = (f: Pick<PlanFood, 'kind' | 'id'>): string => `${f.kind}:${f.id}`;
const cmp = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

/** Own average kcal share per meal; equal 25% each when fewer than 7 logged days. Sums to 1. */
export function mealShares(history: { meal: Meal; kcal: number; date: string }[]): Record<Meal, number> {
  const rows = history.filter((h) => Number.isFinite(h.kcal) && h.kcal >= 0 && PLAN_MEALS.includes(h.meal));
  const days = new Set(rows.map((r) => r.date));
  if (days.size < MIN_HISTORY_DAYS) return equalShares();
  const sums: Record<Meal, number> = { breakfast: 0, lunch: 0, snacks: 0, dinner: 0 };
  for (const r of rows) sums[r.meal] += r.kcal;
  const total = PLAN_MEALS.reduce((s, m) => s + sums[m], 0);
  if (total <= 0) return equalShares();
  const shares: Record<Meal, number> = { breakfast: 0, lunch: 0, snacks: 0, dinner: 0 };
  for (const m of PLAN_MEALS) shares[m] = Math.round((sums[m] / total) * 10000) / 10000;
  const diff = 1 - PLAN_MEALS.reduce((s, m) => s + shares[m], 0);
  const largest = PLAN_MEALS.reduce((best, m) => (sums[m] > sums[best] ? m : best), PLAN_MEALS[0]);
  shares[largest] = Math.round((shares[largest] + diff) * 10000) / 10000;
  return shares;
}

/** user_food and recipe are the user's own (always allowed); food needs the diet tag (same rule as T-17 search). */
export function allowedForDiet(f: PlanFood, diet: DietType): boolean {
  if (f.kind !== 'food') return true;
  return f.dietTags !== null && f.dietTags.includes(diet);
}

/** Amount for a kcal need, snapped to half portions of the first portion, else to 10 g. */
function snap(food: PlanFood, kcalNeeded: number): { grams: number; qty: number; unit: string } | null {
  if (!(food.per100.kcal > 0) || !(kcalNeeded > 0)) return null;
  const rawGrams = (kcalNeeded / food.per100.kcal) * 100;
  const portion = food.portions.find((p) => Number.isFinite(p.grams) && p.grams > 0);
  if (portion) {
    const qty = Math.max(0.5, Math.round((rawGrams / portion.grams) * 2) / 2);
    return { grams: portion.grams * qty, qty, unit: portion.unit };
  }
  const grams = Math.max(10, Math.round(rawGrams / 10) * 10);
  return { grams, qty: grams, unit: 'g' };
}

function makeItem(food: PlanFood, meal: Meal, kcalNeeded: number): PlanItem | null {
  const s = snap(food, kcalNeeded);
  if (!s) return null;
  const n = nutritionFor({ grams: s.grams, per100: food.per100 });
  return { foodKey: foodKeyOf(food), name: food.name, meal, grams: s.grams, qty: s.qty, unit: s.unit, ...n };
}

export function sumItems(items: PlanItem[]): PlanTarget {
  return {
    kcal: Math.round(items.reduce((s, i) => s + i.kcal, 0)),
    protein_g: round1(items.reduce((s, i) => s + i.protein_g, 0)),
    fat_g: round1(items.reduce((s, i) => s + i.fat_g, 0)),
    carbs_g: round1(items.reduce((s, i) => s + i.carbs_g, 0)),
  };
}

export function evaluate(totals: PlanTarget, target: PlanTarget): PlanMiss[] {
  const misses: PlanMiss[] = [];
  if (Math.abs(totals.kcal - target.kcal) > KCAL_TOL * target.kcal) misses.push('kcal');
  if (totals.protein_g < PROTEIN_MIN * target.protein_g) misses.push('protein');
  if (Math.abs(totals.fat_g - target.fat_g) > MACRO_TOL * target.fat_g) misses.push('fat');
  if (Math.abs(totals.carbs_g - target.carbs_g) > MACRO_TOL * target.carbs_g) misses.push('carbs');
  return misses;
}

function emptyPlan(): DayPlan {
  return {
    items: [],
    totals: { kcal: 0, protein_g: 0, fat_g: 0, carbs_g: 0 },
    fits: false,
    misses: ['kcal', 'protein', 'fat', 'carbs'],
  };
}

/** FNV-1a 32-bit hash: deterministic, no randomness. */
function hash32(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

/** Deterministic per (seed, meal) shuffle: order by hash of seed|meal|foodKey so each day/meal gets its own order and pairs. */
function shuffled(list: PlanFood[], seed: number, meal: Meal): PlanFood[] {
  const sd = Math.trunc(Number.isFinite(seed) ? seed : 0);
  return list
    .map((f) => ({ f, h: hash32(`${sd}|${meal}|${foodKeyOf(f)}`) }))
    .sort((a, b) => a.h - b.h || cmp(foodKeyOf(a.f), foodKeyOf(b.f)))
    .map((x) => x.f);
}

/** Greedy, deterministic day: two foods per meal (60% / 40% of the meal's kcal). Target is never altered. */
export function generateDay(args: {
  target: PlanTarget;
  foods: PlanFood[];
  diet: DietType;
  shares: Record<Meal, number>;
  seed: number;
}): DayPlan {
  const { target, foods, diet, shares, seed } = args;
  if (!Number.isFinite(target.kcal) || target.kcal <= 0) return emptyPlan();
  const usable = foods
    .filter((f) => f.per100.kcal > 0 && allowedForDiet(f, diet))
    .sort((a, b) => cmp(foodKeyOf(a), foodKeyOf(b)));
  const ratio = target.protein_g / target.kcal;
  const protRatio = (f: PlanFood): number => f.per100.protein_g / f.per100.kcal;
  const items: PlanItem[] = [];
  const usedKeys = new Set<string>();

  for (const meal of PLAN_MEALS) {
    const share = shares[meal];
    if (!(share > 0)) continue;
    const mealKcal = Math.round(target.kcal * share);
    const cands = shuffled(
      usable.filter((f) => f.meals.includes(meal)),
      seed,
      meal,
    );
    const head = cands[0];
    if (!head || mealKcal <= 0) continue;

    const qualifying = cands.find((f) => protRatio(f) >= ratio);
    const first = qualifying ?? cands.reduce((best, f) => (protRatio(f) > protRatio(best) ? f : best), head);
    const at = cands.indexOf(first);
    const others = [...cands.slice(at + 1), ...cands.slice(0, at)];
    const second = others.find((f) => !usedKeys.has(foodKeyOf(f))) ?? others[0];

    const item1 = makeItem(first, meal, second ? mealKcal * FIRST_ITEM_SHARE : mealKcal);
    const item2 = second ? makeItem(second, meal, mealKcal * (1 - FIRST_ITEM_SHARE)) : null;
    for (const it of [item1, item2]) {
      if (!it) continue;
      items.push(it);
      usedKeys.add(it.foodKey);
    }
  }

  const totals = sumItems(items);
  const misses = evaluate(totals, target);
  return { items, totals, fits: misses.length === 0, misses };
}

/** Same-meal alternatives with equal kcal and protein within 5 g, closest macros first. */
export function swapOptions(args: { item: PlanItem; foods: PlanFood[]; diet: DietType; limit?: number }): PlanItem[] {
  const { item, foods, diet } = args;
  const limit = args.limit ?? 3;
  if (!(item.kcal > 0) || limit <= 0) return [];
  const scored: { it: PlanItem; dist: number }[] = [];
  for (const f of foods) {
    if (foodKeyOf(f) === item.foodKey || !f.meals.includes(item.meal) || !allowedForDiet(f, diet)) continue;
    const it = makeItem(f, item.meal, item.kcal);
    if (!it) continue;
    const dP = Math.abs(it.protein_g - item.protein_g);
    if (dP > SWAP_PROTEIN_TOL_G) continue;
    scored.push({ it, dist: dP + Math.abs(it.fat_g - item.fat_g) + Math.abs(it.carbs_g - item.carbs_g) });
  }
  scored.sort((a, b) => a.dist - b.dist || cmp(a.it.foodKey, b.it.foodKey));
  return scored.slice(0, limit).map((s) => s.it);
}

/** Sum grams per food over all days; recipes expand to ingredients; each line rounded up to 10 g; sorted by name. */
export function groceryList(days: DayPlan[], foods: PlanFood[]): { foodKey: string; name: string; grams: number }[] {
  const byKey = new Map(foods.map((f) => [foodKeyOf(f), f] as const));
  const acc = new Map<string, { name: string; grams: number }>();
  const add = (foodKey: string, name: string, grams: number): void => {
    const cur = acc.get(foodKey);
    if (cur) cur.grams += grams;
    else acc.set(foodKey, { name, grams });
  };
  for (const day of days) {
    for (const it of day.items) {
      const food = byKey.get(it.foodKey);
      if (food && food.kind === 'recipe' && food.ingredients && food.ingredients.length > 0) {
        for (const ing of food.ingredients) add(ing.foodKey, ing.name, (it.grams * ing.gramsPer100) / 100);
      } else {
        add(it.foodKey, it.name, it.grams);
      }
    }
  }
  return [...acc.entries()]
    .map(([foodKey, v]) => ({ foodKey, name: v.name, grams: Math.ceil(Math.round(v.grams * 1e6) / 1e6 / 10) * 10 }))
    .sort((a, b) => cmp(a.name, b.name) || cmp(a.foodKey, b.foodKey));
}
