// Pure helpers for the Today page and food search (no network, no React).
import { nutritionFor, toGrams } from './units';
import type { Nutrition, Per100, Portion } from './units';

export const MEALS = ['breakfast', 'lunch', 'snacks', 'dinner'] as const;
export type Meal = (typeof MEALS)[number];

export const MEAL_LABEL: Record<Meal, string> = {
  breakfast: 'Breakfast',
  lunch: 'Lunch',
  snacks: 'Snacks',
  dinner: 'Dinner',
};

/** A food from `foods` or `user_foods`, in the shape the add-food form needs. */
export interface FoodCandidate {
  kind: 'food' | 'user';
  id: string;
  name: string;
  name_hi: string | null;
  per100: Per100;
  portions: Portion[];
  verified: boolean;
  /** True for estimated dishes (source starts with "Estimated"): shown with a label, never a tick. */
  estimated?: boolean;
  /** `foods.source_type` ('curated' | 'usda' | 'off'); shared foods only. */
  sourceType?: string;
  /** True for a user food that was made by the recipe builder (`user_foods.recipe_id` set). */
  recipe?: boolean;
  /** Fibre per 100 g when known (used by the recipe builder). */
  fiber100?: number;
}

/** Reads the `portions` jsonb column; ignores malformed entries. */
export function parsePortions(json: unknown): Portion[] {
  if (!Array.isArray(json)) return [];
  const out: Portion[] = [];
  for (const p of json) {
    if (typeof p !== 'object' || p === null) continue;
    const r = p as Record<string, unknown>;
    if (typeof r.unit === 'string' && typeof r.grams === 'number' && r.grams > 0) {
      out.push({ unit: r.unit, grams: r.grams });
    }
  }
  return out;
}

/** A shared food is shown only if its diet_tags contain the user's diet_type (null tags: hidden). */
export function matchesDiet(tags: readonly string[] | null, dietType: string): boolean {
  return tags !== null && tags.includes(dietType);
}

/** Lower-case words made only of letters and digits (user input can never break query syntax). */
export function searchWords(text: string): string[] {
  return text
    .toLowerCase()
    .split(/[^\p{L}\p{M}\p{N}]+/u)
    .filter((w) => w.length > 0);
}

/**
 * Builds a to_tsquery string for word-prefix search: "dal ta" -> "dal:* & ta:*".
 * Returns null when nothing searchable is left.
 */
export function toPrefixQuery(text: string): string | null {
  const words = searchWords(text);
  return words.length === 0 ? null : words.map((w) => `${w}:*`).join(' & ');
}

export interface DayTotals {
  kcal: number;
  protein_g: number;
  fat_g: number;
  carbs_g: number;
}

/** Sums logged nutrition for a day. */
export function dayTotals(
  logs: readonly { kcal: number; protein_g: number; fat_g: number; carbs_g: number }[],
): DayTotals {
  const t: DayTotals = { kcal: 0, protein_g: 0, fat_g: 0, carbs_g: 0 };
  for (const l of logs) {
    t.kcal += l.kcal;
    t.protein_g += l.protein_g;
    t.fat_g += l.fat_g;
    t.carbs_g += l.carbs_g;
  }
  return t;
}

/** Nutrition + grams for a quantity of a candidate; null when the unit has no portion. */
export function entryNutrition(
  c: Pick<FoodCandidate, 'per100' | 'portions'>,
  qty: number,
  unit: string,
): (Nutrition & { grams: number }) | null {
  const grams = toGrams({ qty, unit, portions: c.portions });
  if (grams === null) return null;
  return { grams, ...nutritionFor({ grams, per100: c.per100 }) };
}

/** Rescales a logged entry to a new quantity of the same unit (snapshot values stay proportional). */
export function scaleLog(
  log: {
    qty: number;
    grams: number;
    kcal: number;
    protein_g: number;
    fat_g: number;
    carbs_g: number;
  },
  qty: number,
): { qty: number; grams: number } & Nutrition {
  const f = log.qty > 0 ? qty / log.qty : 0;
  const round1 = (n: number): number => Math.round(n * 10) / 10;
  return {
    qty,
    grams: round1(log.grams * f),
    kcal: Math.round(log.kcal * f),
    protein_g: round1(log.protein_g * f),
    fat_g: round1(log.fat_g * f),
    carbs_g: round1(log.carbs_g * f),
  };
}
