// Pure helpers for the meal plan screen (T-61b): candidate foods from the user's own history,
// plan rows <-> plan items, the log row for "Log this", and the grocery text. No network, no React.
import type { Food, UserFood } from '../api/foods';
import type { MealPlanItem, MealPlanItemInput } from '../api/mealPlans';
import type { Recipe } from '../api/recipes';
import { parsePortions } from './foodSearch';
import { PLAN_MEALS, allowedForDiet, evaluate, sumItems } from './mealPlan';
import type { DayPlan, DietType, Meal, PlanFood, PlanItem, PlanTarget } from './mealPlan';
import { nutritionFor, toGrams } from './units';

export const NOT_ENOUGH_FOODS =
  'Log a few more days of food so we can build a plan from what you eat.';

export interface PlanLogRow {
  date: string;
  meal: string | null;
  kcal: number;
  food_id: string | null;
  user_food_id: string | null;
}
export interface PlanRecipeItem {
  recipe_id: string;
  food_id: string | null;
  user_food_id: string | null;
  grams: number;
}

/** Side facts the log row needs but PlanFood does not carry. Plain object: it is persisted as JSON. */
export interface FoodMeta {
  verified: boolean;
  /** user_foods id to log with (the food itself, or a recipe's linked food). */
  userFoodId: string | null;
}
export interface PlanSource {
  foods: PlanFood[];
  meta: Record<string, FoodMeta>;
  history: { meal: Meal; kcal: number; date: string }[];
}

const isMeal = (m: string | null): m is Meal =>
  m !== null && (PLAN_MEALS as readonly string[]).includes(m);

/**
 * Candidates for the planner: (a) foods logged in the window with the meals they were logged in,
 * (b) the user's own foods (all four meals) and recipes (lunch and dinner, plus where logged).
 * A recipe is one candidate even though it is also a `user_foods` row (T-31 link).
 */
export function buildPlanSource(args: {
  logs: readonly PlanLogRow[];
  foods: readonly Food[];
  userFoods: readonly UserFood[];
  recipes: readonly Recipe[];
  recipeItems: readonly PlanRecipeItem[];
}): PlanSource {
  const foodById = new Map(args.foods.map((f) => [f.id, f] as const));
  const userFoodById = new Map(args.userFoods.map((f) => [f.id, f] as const));
  const recipeByUserFood = new Map<string, Recipe>();
  for (const r of args.recipes)
    if (r.user_food_id !== null) recipeByUserFood.set(r.user_food_id, r);

  const keyOfUserFood = (id: string): string => {
    const r = recipeByUserFood.get(id);
    return r ? `recipe:${r.id}` : `user_food:${id}`;
  };

  const loggedMeals = new Map<string, Set<Meal>>();
  const history: PlanSource['history'] = [];
  for (const l of args.logs) {
    const key =
      l.food_id !== null
        ? `food:${l.food_id}`
        : l.user_food_id !== null
          ? keyOfUserFood(l.user_food_id)
          : null;
    if (isMeal(l.meal)) {
      history.push({ meal: l.meal, kcal: l.kcal, date: l.date });
      if (key !== null) {
        const set = loggedMeals.get(key) ?? new Set<Meal>();
        set.add(l.meal);
        loggedMeals.set(key, set);
      }
    }
  }
  const mealsFor = (key: string, base: readonly Meal[]): Meal[] => {
    const merged = new Set<Meal>([...base, ...(loggedMeals.get(key) ?? [])]);
    return PLAN_MEALS.filter((m) => merged.has(m));
  };

  const out: PlanFood[] = [];
  const meta: Record<string, FoodMeta> = {};

  for (const key of loggedMeals.keys()) {
    if (!key.startsWith('food:')) continue;
    const f = foodById.get(key.slice(5));
    if (!f) continue;
    out.push({
      kind: 'food',
      id: f.id,
      name: f.name,
      per100: {
        kcal: f.kcal_100g,
        protein_g: f.protein_100g,
        fat_g: f.fat_100g,
        carbs_g: f.carbs_100g,
      },
      portions: parsePortions(f.portions),
      dietTags: f.diet_tags,
      meals: mealsFor(key, []),
    });
    meta[key] = { verified: f.verified, userFoodId: null };
  }

  for (const uf of args.userFoods) {
    if (uf.recipe_id !== null || recipeByUserFood.has(uf.id)) continue; // recipes below
    const key = `user_food:${uf.id}`;
    out.push({
      kind: 'user_food',
      id: uf.id,
      name: uf.name,
      per100: {
        kcal: uf.kcal_100g,
        protein_g: uf.protein_100g,
        fat_g: uf.fat_100g,
        carbs_g: uf.carbs_100g,
      },
      portions: parsePortions(uf.portions),
      dietTags: null,
      meals: [...PLAN_MEALS],
    });
    meta[key] = { verified: false, userFoodId: uf.id };
  }

  const itemsByRecipe = new Map<string, PlanRecipeItem[]>();
  for (const it of args.recipeItems) {
    const list = itemsByRecipe.get(it.recipe_id) ?? [];
    list.push(it);
    itemsByRecipe.set(it.recipe_id, list);
  }

  for (const r of args.recipes) {
    const uf = r.user_food_id !== null ? userFoodById.get(r.user_food_id) : undefined;
    if (!uf) continue;
    const key = `recipe:${r.id}`;
    const items = itemsByRecipe.get(r.id) ?? [];
    // Per 100 g of the cooked dish (T-31): ingredient grams / cooked weight (raw total if unknown).
    const rawTotal = items.reduce((s, i) => s + i.grams, 0);
    const total =
      r.cooked_weight_g !== null && r.cooked_weight_g > 0 ? r.cooked_weight_g : rawTotal;
    const ingredients =
      total > 0
        ? items.map((i) => {
            const isShared = i.food_id !== null;
            const id = i.food_id ?? i.user_food_id ?? '';
            const name = isShared ? foodById.get(id)?.name : userFoodById.get(id)?.name;
            return {
              foodKey: `${isShared ? 'food' : 'user_food'}:${id}`,
              name: name ?? 'Ingredient',
              gramsPer100: (i.grams / total) * 100,
            };
          })
        : [];
    out.push({
      kind: 'recipe',
      id: r.id,
      name: r.name,
      per100: {
        kcal: uf.kcal_100g,
        protein_g: uf.protein_100g,
        fat_g: uf.fat_100g,
        carbs_g: uf.carbs_100g,
      },
      portions: parsePortions(uf.portions),
      dietTags: null,
      meals: mealsFor(key, ['lunch', 'dinner']),
      ingredients,
    });
    meta[key] = { verified: false, userFoodId: uf.id };
  }

  return { foods: out, meta, history };
}

/** True when every meal that gets a kcal share has at least 2 usable foods (T-61 step 1). */
export function hasEnoughFoods(
  foods: readonly PlanFood[],
  shares: Record<Meal, number>,
  diet: DietType,
): boolean {
  return PLAN_MEALS.every((m) => {
    if (!(shares[m] > 0)) return true;
    return (
      foods.filter((f) => f.meals.includes(m) && f.per100.kcal > 0 && allowedForDiet(f, diet))
        .length >= 2
    );
  });
}

export type RowItem = PlanItem & { id: string; dayIndex: number };

const KINDS = ['food', 'user_food', 'recipe'] as const;
type Kind = (typeof KINDS)[number];

function splitKey(foodKey: string): { kind: Kind; id: string } {
  const at = foodKey.indexOf(':');
  const kind = KINDS.find((k) => k === foodKey.slice(0, at));
  return { kind: kind ?? 'food', id: foodKey.slice(at + 1) };
}

export function foodKeyOfRow(
  r: Pick<MealPlanItem, 'food_id' | 'user_food_id' | 'recipe_id'>,
): string {
  if (r.food_id !== null) return `food:${r.food_id}`;
  if (r.user_food_id !== null) return `user_food:${r.user_food_id}`;
  return `recipe:${r.recipe_id ?? ''}`;
}

export function itemFromRow(r: MealPlanItem): RowItem {
  return {
    id: r.id,
    dayIndex: r.day_index,
    foodKey: foodKeyOfRow(r),
    name: r.name_snapshot,
    meal: r.meal as Meal,
    grams: r.grams,
    qty: r.qty,
    unit: r.unit,
    kcal: r.kcal,
    protein_g: r.protein_g,
    fat_g: r.fat_g,
    carbs_g: r.carbs_g,
  };
}

/** The columns of a plan item row for a generated or swapped item. Exactly one food id is set. */
export function rowFromItem(
  item: PlanItem,
): Omit<MealPlanItemInput, 'id' | 'plan_id' | 'day_index'> {
  const { kind, id } = splitKey(item.foodKey);
  return {
    meal: item.meal,
    food_id: kind === 'food' ? id : null,
    user_food_id: kind === 'user_food' ? id : null,
    recipe_id: kind === 'recipe' ? id : null,
    name_snapshot: item.name,
    qty: item.qty,
    unit: item.unit,
    grams: item.grams,
    kcal: item.kcal,
    protein_g: item.protein_g,
    fat_g: item.fat_g,
    carbs_g: item.carbs_g,
  };
}

/** Totals and fit of one day, recomputed from its items (so a swap updates them). */
export function dayFromItems(items: readonly PlanItem[], target: PlanTarget): DayPlan {
  const list = [...items];
  const totals = sumItems(list);
  const misses = evaluate(totals, target);
  return { items: list, totals, fits: misses.length === 0, misses };
}

export interface NewPlanLog {
  id: string;
  date: string;
  meal: Meal;
  food_id: string | null;
  user_food_id: string | null;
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

/**
 * The food log for "Log this": same snapshot path as the Today add form (toGrams + nutritionFor
 * from the food's current data). A recipe is logged through its linked user food (T-31).
 * Null when the food is gone, so the user can swap it instead of logging a made-up number.
 */
export function planLogRow(args: {
  item: PlanItem;
  food: PlanFood | undefined;
  meta: FoodMeta | undefined;
  date: string;
  id: string;
}): NewPlanLog | null {
  const { item, food, meta, date, id } = args;
  if (!food || !meta) return null;
  const grams = toGrams({ qty: item.qty, unit: item.unit, portions: food.portions }) ?? item.grams;
  const n = nutritionFor({ grams, per100: food.per100 });
  const shared = food.kind === 'food';
  if (!shared && meta.userFoodId === null) return null;
  return {
    id,
    date,
    meal: item.meal,
    food_id: shared ? food.id : null,
    user_food_id: shared ? null : meta.userFoodId,
    name_snapshot: food.name,
    qty: item.qty,
    unit: item.unit,
    grams,
    ...n,
    unverified: !(shared && meta.verified),
  };
}

/** One line per food, "Rice — 800 g". */
export function groceryText(lines: readonly { name: string; grams: number }[]): string {
  return lines.map((l) => `${l.name} — ${l.grams} g`).join('\n');
}
