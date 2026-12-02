// Portion unit conversion. Plain arithmetic: grams = portion grams x quantity;
// nutrition = per-100 g values scaled by grams / 100.

export const UNITS = ['g', 'ml', 'katori', 'roti', 'piece', 'tbsp', 'cup', 'serving'] as const;
export type Unit = (typeof UNITS)[number];

export interface Portion {
  unit: string;
  grams: number;
}

export interface Per100 {
  kcal: number;
  protein_g: number;
  fat_g: number;
  carbs_g: number;
}

export interface Nutrition {
  kcal: number;
  protein_g: number;
  fat_g: number;
  carbs_g: number;
}

const isUnit = (u: string): u is Unit => (UNITS as readonly string[]).includes(u);

const round1 = (n: number): number => Math.round(n * 10) / 10;

/** 'g' -> qty; other units -> portion.grams x qty if such a portion exists, else null. */
export function toGrams(args: { qty: number; unit: string; portions: readonly Portion[] }): number | null {
  const { qty, unit, portions } = args;
  if (!Number.isFinite(qty) || qty < 0) return null;
  if (unit === 'g') return qty;
  if (!isUnit(unit)) return null;
  const portion = portions.find((p) => p.unit === unit);
  if (!portion || !Number.isFinite(portion.grams)) return null;
  return portion.grams * qty;
}

/** Nutrition for an amount in grams from per-100 g values; kcal integer, grams 1 decimal. */
export function nutritionFor(args: { grams: number; per100: Per100 }): Nutrition {
  const f = args.grams / 100;
  const { per100 } = args;
  return {
    kcal: Math.round(per100.kcal * f),
    protein_g: round1(per100.protein_g * f),
    fat_g: round1(per100.fat_g * f),
    carbs_g: round1(per100.carbs_g * f),
  };
}

/** 'g' always; other units only if present in portions. */
export function availableUnits(portions: readonly Portion[]): Unit[] {
  return UNITS.filter((u) => u === 'g' || portions.some((p) => p.unit === u));
}
