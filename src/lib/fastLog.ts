// Pure helpers for fast logging: recent foods, copy day, templates, favourites, custom foods.
import { entryNutrition, parsePortions } from './foodSearch';
import type { FoodCandidate, Meal } from './foodSearch';
import type { Portion } from './units';

/** The columns of a food log that copying and templating need. */
export interface LogLike {
  id: string;
  date: string;
  meal: string | null;
  food_id: string | null;
  user_food_id: string | null;
  quick_kcal: number | null;
  name_snapshot: string;
  qty: number;
  unit: string;
  grams: number;
  kcal: number;
  protein_g: number;
  fat_g: number;
  carbs_g: number;
  unverified: boolean;
  created_at: string;
}

export interface NewLog {
  id: string;
  date: string;
  meal: Meal | null;
  food_id: string | null;
  user_food_id: string | null;
  quick_kcal: number | null;
  name_snapshot: string;
  qty: number;
  unit: string;
  grams: number;
  kcal: number;
  protein_g: number;
  fat_g: number;
  carbs_g: number;
  unverified: boolean;
}

export interface TemplateItemLike {
  food_id: string | null;
  user_food_id: string | null;
  qty: number;
  unit: string;
  grams: number;
}

export interface NewTemplateItem extends TemplateItemLike {
  id: string;
  template_id: string;
}

export const RECENT_LIMIT = 20;

export interface RecentFood {
  kind: 'food' | 'user';
  id: string;
  name: string;
  qty: number;
  unit: string;
}

/**
 * The last `limit` distinct foods logged, newest first, with the qty/unit of the latest log.
 * Distinct = same food id and same name_snapshot. Quick-add entries have no food and are skipped.
 */
export function recentFoods(logs: readonly LogLike[], limit = RECENT_LIMIT): RecentFood[] {
  const sorted = [...logs].sort((a, b) => b.created_at.localeCompare(a.created_at));
  const seen = new Set<string>();
  const out: RecentFood[] = [];
  for (const l of sorted) {
    const kind = l.food_id !== null ? 'food' : l.user_food_id !== null ? 'user' : null;
    const id = l.food_id ?? l.user_food_id;
    if (kind === null || id === null) continue;
    const key = `${kind}:${id}:${l.name_snapshot}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ kind, id, name: l.name_snapshot, qty: l.qty, unit: l.unit });
    if (out.length >= limit) break;
  }
  return out;
}

const asMeal = (m: string | null): Meal | null =>
  m === 'breakfast' || m === 'lunch' || m === 'snacks' || m === 'dinner' ? m : null;

/** Copies logs to another date with new ids (snapshot values are kept as they were). */
export function copyLogs(logs: readonly LogLike[], toDate: string, newId: () => string): NewLog[] {
  return logs.map((l) => ({
    id: newId(),
    date: toDate,
    meal: asMeal(l.meal),
    food_id: l.food_id,
    user_food_id: l.user_food_id,
    quick_kcal: l.quick_kcal,
    name_snapshot: l.name_snapshot,
    qty: l.qty,
    unit: l.unit,
    grams: l.grams,
    kcal: l.kcal,
    protein_g: l.protein_g,
    fat_g: l.fat_g,
    carbs_g: l.carbs_g,
    unverified: l.unverified,
  }));
}

/** Template items from a meal's logs. Quick-add entries have no food, so they are left out. */
export function logsToTemplateItems(
  logs: readonly LogLike[],
  templateId: string,
  newId: () => string,
): NewTemplateItem[] {
  const out: NewTemplateItem[] = [];
  for (const l of logs) {
    if (l.food_id === null && l.user_food_id === null) continue;
    out.push({
      id: newId(),
      template_id: templateId,
      food_id: l.food_id,
      user_food_id: l.user_food_id,
      qty: l.qty,
      unit: l.unit,
      grams: l.grams,
    });
  }
  return out;
}

/** Map key used by applyTemplateItems for a candidate. */
export const candidateKey = (c: Pick<FoodCandidate, 'kind' | 'id'>): string => `${c.kind}:${c.id}`;

/**
 * Turns template items into logs for one meal. Nutrition is recomputed from the current food data
 * for the stored qty/unit. Items whose food is gone or whose unit has no portion are counted in
 * `skipped` instead of being logged with wrong numbers.
 */
export function applyTemplateItems(
  items: readonly TemplateItemLike[],
  foods: ReadonlyMap<string, FoodCandidate>,
  meal: Meal,
  date: string,
  newId: () => string,
): { logs: NewLog[]; skipped: number } {
  const logs: NewLog[] = [];
  let skipped = 0;
  for (const it of items) {
    const key = it.food_id !== null ? `food:${it.food_id}` : `user:${it.user_food_id ?? ''}`;
    const f = foods.get(key);
    const n = f ? entryNutrition(f, it.qty, it.unit) : null;
    if (!f || !n) {
      skipped += 1;
      continue;
    }
    logs.push({
      id: newId(),
      date,
      meal,
      food_id: f.kind === 'food' ? f.id : null,
      user_food_id: f.kind === 'user' ? f.id : null,
      quick_kcal: null,
      name_snapshot: f.name,
      qty: it.qty,
      unit: it.unit,
      grams: n.grams,
      kcal: n.kcal,
      protein_g: n.protein_g,
      fat_g: n.fat_g,
      carbs_g: n.carbs_g,
      unverified: !(f.kind === 'food' && f.verified),
    });
  }
  return { logs, skipped };
}

interface FoodRowLike {
  id: string;
  name: string;
  name_hi: string | null;
  kcal_100g: number;
  protein_100g: number;
  fat_100g: number;
  carbs_100g: number;
  portions: unknown;
  fiber_100g?: number | null;
}

/** A `foods` row as a candidate. Verified only when the row is verified. */
export function candidateFromFood(
  f: FoodRowLike & { verified: boolean; source: string; source_type?: string },
): FoodCandidate {
  return {
    kind: 'food',
    id: f.id,
    name: f.name,
    name_hi: f.name_hi,
    per100: {
      kcal: f.kcal_100g,
      protein_g: f.protein_100g,
      fat_g: f.fat_100g,
      carbs_g: f.carbs_100g,
    },
    portions: parsePortions(f.portions),
    verified: f.verified,
    estimated: !f.verified && f.source.startsWith('Estimated'),
    sourceType: f.source_type,
    fiber100: f.fiber_100g ?? undefined,
  };
}

/** A `user_foods` row as a candidate (never verified). */
export function candidateFromUserFood(
  f: FoodRowLike & { recipe_id?: string | null },
): FoodCandidate {
  return {
    kind: 'user',
    id: f.id,
    name: f.name,
    name_hi: f.name_hi,
    per100: {
      kcal: f.kcal_100g,
      protein_g: f.protein_100g,
      fat_g: f.fat_100g,
      carbs_g: f.carbs_100g,
    },
    portions: parsePortions(f.portions),
    verified: false,
    recipe: f.recipe_id != null,
    fiber100: f.fiber_100g ?? undefined,
  };
}

// ---- Favourites (a convenience list kept in localStorage; may be lost) ----

/** Reads the stored favourites value; anything that is not a list of strings gives []. */
export function parseFavourites(raw: string | null): string[] {
  if (raw === null) return [];
  try {
    const v: unknown = JSON.parse(raw);
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

/** Adds the key when missing, removes it when present. */
export function toggleFavourite(list: readonly string[], key: string): string[] {
  return list.includes(key) ? list.filter((k) => k !== key) : [...list, key];
}

// ---- Custom food validation ----

export interface CustomFoodInput {
  name: string;
  kcal_100g: number | null;
  protein_100g: number | null;
  fat_100g: number | null;
  carbs_100g: number | null;
  portions: Portion[];
}

export type CustomFoodErrors = Partial<
  Record<'name' | 'kcal_100g' | 'protein_100g' | 'fat_100g' | 'carbs_100g' | 'energy', string>
>;

export const ENERGY_WARN = 0.2;
export const ENERGY_ERROR = 0.35;

/**
 * Same energy rule as scripts/validate-foods.ts (T-16): calc = 4 x protein + 4 x carbs + 9 x fat
 * (Atwater factors). A gap above 35 % of the entered kcal is an error; above 20 % only a warning.
 */
export function energyGap(kcal: number, protein: number, fat: number, carbs: number): number {
  const calc = 4 * protein + 4 * carbs + 9 * fat;
  return kcal > 0 ? Math.abs(kcal - calc) / kcal : calc > 0 ? 1 : 0;
}

export function validateCustomFood(f: CustomFoodInput): {
  errors: CustomFoodErrors;
  warning: string | null;
} {
  const errors: CustomFoodErrors = {};
  if (f.name.trim().length === 0) errors.name = 'Enter a name.';
  if (f.kcal_100g === null || f.kcal_100g < 0 || f.kcal_100g > 900) {
    errors.kcal_100g = 'Calories per 100 g must be between 0 and 900.';
  }
  const macros = [
    ['protein_100g', f.protein_100g],
    ['fat_100g', f.fat_100g],
    ['carbs_100g', f.carbs_100g],
  ] as const;
  for (const [k, v] of macros) {
    if (v === null || v < 0 || v > 100) errors[k] = 'Enter a number from 0 to 100 g.';
  }
  let warning: string | null = null;
  if (
    Object.keys(errors).length === 0 &&
    f.kcal_100g !== null &&
    f.protein_100g !== null &&
    f.fat_100g !== null &&
    f.carbs_100g !== null
  ) {
    const gap = energyGap(f.kcal_100g, f.protein_100g, f.fat_100g, f.carbs_100g);
    if (gap > ENERGY_ERROR) {
      errors.energy = "Calories don't match protein, fat and carbs. Please check the numbers.";
    } else if (gap > ENERGY_WARN) {
      warning = 'Calories are a bit different from protein, fat and carbs. Check the label.';
    }
  }
  return { errors, warning };
}
