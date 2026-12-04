import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { addFoodLogs } from '../api/foodLogs';
import { getFoodsByIds, listUserFoods } from '../api/foods';
import type { Food, UserFood } from '../api/foods';
import {
  getPlanForWeek,
  listAllRecipeItems,
  listLogsSince,
  listPlanItems,
  savePlan,
  updatePlanItem,
} from '../api/mealPlans';
import type { MealPlan, MealPlanItem } from '../api/mealPlans';
import { listRecipes } from '../api/recipes';
import type { Recipe } from '../api/recipes';
import { addDays, localToday, weekStartMonday } from '../lib/dates';
import { generateDay, mealShares } from '../lib/mealPlan';
import type { DietType, PlanFood, PlanItem, PlanTarget } from '../lib/mealPlan';
import { useProfile } from './useProfile';
import { useSession } from './useSession';
import { useTarget } from './useTarget';
import { buildPlanSource, planLogRow, rowFromItem } from '../lib/planBuild';
import type { PlanLogRow, PlanRecipeItem, PlanSource } from '../lib/planBuild';

const HISTORY_DAYS = 28;
const CHUNK = 100;

// Query data stays plain JSON (no Map/Set): the query cache is persisted to IndexedDB.
export interface StoredPlan {
  plan: MealPlan;
  items: MealPlanItem[];
}

const planKey = (userId: string, weekStart: string) => ['mealPlan', userId, weekStart] as const;
const sourceKey = (userId: string, today: string) => ['planSource', userId, today] as const;

async function foodsByIds(ids: string[]): Promise<Food[]> {
  const out: Food[] = [];
  for (let i = 0; i < ids.length; i += CHUNK) {
    const { data, error } = await getFoodsByIds(ids.slice(i, i + CHUNK));
    if (error) throw error;
    out.push(...((data ?? []) as Food[]));
  }
  return out;
}

/** The candidate foods and meal history the plan is built from (last 28 days of logs + own foods). */
export function usePlanSource(userId: string, today: string, enabled: boolean) {
  return useQuery({
    queryKey: sourceKey(userId, today),
    enabled,
    queryFn: async (): Promise<PlanSource> => {
      const since = addDays(today, -HISTORY_DAYS);
      const [logs, userFoods, recipes, recipeItems] = await Promise.all([
        listLogsSince(since),
        listUserFoods(),
        listRecipes(),
        listAllRecipeItems(),
      ]);
      for (const r of [logs, userFoods, recipes, recipeItems]) if (r.error) throw r.error;
      const logRows = (logs.data ?? []) as PlanLogRow[];
      const items = (recipeItems.data ?? []) as PlanRecipeItem[];
      const ids = [
        ...new Set([
          ...logRows.flatMap((l) => (l.food_id !== null ? [l.food_id] : [])),
          ...items.flatMap((i) => (i.food_id !== null ? [i.food_id] : [])),
        ]),
      ];
      const foods = await foodsByIds(ids);
      return buildPlanSource({
        logs: logRows,
        foods,
        userFoods: (userFoods.data ?? []) as UserFood[],
        recipes: (recipes.data ?? []) as Recipe[],
        recipeItems: items,
      });
    },
  });
}

/** This week's live plan with its items (null = no plan yet). */
export function useStoredPlan(userId: string, weekStart: string, enabled: boolean) {
  return useQuery({
    queryKey: planKey(userId, weekStart),
    enabled,
    queryFn: async (): Promise<StoredPlan | null> => {
      const p = await getPlanForWeek(weekStart);
      if (p.error) throw p.error;
      if (!p.data) return null;
      const items = await listPlanItems(p.data.id);
      if (items.error) throw items.error;
      return { plan: p.data, items: items.data as MealPlanItem[] };
    },
  });
}

export function useMealPlanMutations(userId: string, weekStart: string) {
  const qc = useQueryClient();
  const refresh = () => qc.invalidateQueries({ queryKey: planKey(userId, weekStart) });

  // Seven days with seed = day index (T-61a is deterministic). Regenerating soft-deletes the old plan.
  const generate = useMutation({
    mutationFn: async (a: {
      target: PlanTarget;
      diet: DietType;
      source: PlanSource;
      replaceId: string | null;
    }) => {
      const shares = mealShares(a.source.history);
      const planId = crypto.randomUUID();
      const items = [0, 1, 2, 3, 4, 5, 6].flatMap((dayIndex) =>
        generateDay({
          target: a.target,
          foods: a.source.foods,
          diet: a.diet,
          shares,
          seed: dayIndex,
        }).items.map((it) => ({
          id: crypto.randomUUID(),
          plan_id: planId,
          day_index: dayIndex,
          ...rowFromItem(it),
        })),
      );
      const { error } = await savePlan({
        plan: {
          id: planId,
          week_start: weekStart,
          target_kcal: Math.round(a.target.kcal),
          target_protein_g: Math.round(a.target.protein_g),
          target_fat_g: Math.round(a.target.fat_g),
          target_carbs_g: Math.round(a.target.carbs_g),
          diet_type: a.diet,
        },
        items,
        replaceId: a.replaceId,
      });
      if (error) throw new Error(error.message);
    },
    onSettled: refresh,
  });

  const swap = useMutation({
    mutationFn: async (a: { id: string; item: PlanItem }) => {
      const { error } = await updatePlanItem(a.id, rowFromItem(a.item));
      if (error) throw error;
    },
    onSettled: refresh,
  });

  return { generate, swap };
}

/** Inserts food logs for the plan day's date. Nothing is ever logged without a tap. */
export function usePlanLogging() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (a: {
      items: { item: PlanItem; date: string }[];
      foods: PlanFood[];
      meta: PlanSource['meta'];
    }) => {
      const rows = a.items.map(({ item, date }) =>
        planLogRow({
          item,
          food: a.foods.find((f) => `${f.kind}:${f.id}` === item.foodKey),
          meta: a.meta[item.foodKey],
          date,
          id: crypto.randomUUID(),
        }),
      );
      if (rows.some((r) => r === null)) throw new Error('FOOD_GONE');
      const { error } = await addFoodLogs(rows.flatMap((r) => (r ? [{ ...r }] : [])));
      if (error) throw error;
      return a.items.map((i) => i.date);
    },
    onSettled: (dates) => {
      for (const d of new Set(dates ?? []))
        void qc.invalidateQueries({ queryKey: ['foodLogs', d] });
      void qc.invalidateQueries({ queryKey: ['recentFoods'] });
    },
  });
}

export type PlanState =
  | { status: 'loading' | 'error' | 'flagged' | 'no-target' }
  | {
      status: 'ready';
      userId: string;
      timezone: string;
      today: string;
      weekStart: string;
      diet: DietType;
      target: PlanTarget;
      source: PlanSource | undefined;
      stored: StoredPlan | null | undefined;
      loadFailed: boolean;
    };

const DIETS: readonly DietType[] = ['veg', 'egg', 'nonveg', 'jain'];

/**
 * Everything the plan screens need. The planner is disabled (no plan data is even loaded) for
 * safety-flagged users and when the target is missing or hidden (fitness-science "Meal planner").
 */
export function usePlanState(): PlanState {
  const { session } = useSession();
  const userId = session?.user.id ?? '';
  const { data: profile, isError: profileError } = useProfile(session?.user.id);
  const today = profile ? localToday(profile.timezone) : null;
  const weekStart = today ? weekStartMonday(today) : '';
  const target = useTarget(today);
  const flagged = (profile?.safety_flags.length ?? 0) > 0;
  const t = target.data;
  const usable =
    !flagged &&
    t !== undefined &&
    t !== null &&
    !t.hidden &&
    t.kcal !== null &&
    t.protein_g !== null &&
    t.fat_g !== null &&
    t.carbs_g !== null;
  const source = usePlanSource(userId, today ?? '', usable);
  const stored = useStoredPlan(userId, weekStart, usable);

  if (profileError || target.isError) return { status: 'error' };
  if (!profile || today === null) return { status: 'loading' };
  if (flagged) return { status: 'flagged' };
  if (target.isPending) return { status: 'loading' };
  if (!usable || t === null || t === undefined) return { status: 'no-target' };
  const diet = DIETS.find((d) => d === profile.diet_type) ?? 'veg';
  return {
    status: 'ready',
    userId,
    timezone: profile.timezone,
    today,
    weekStart,
    diet,
    target: {
      kcal: t.kcal ?? 0,
      protein_g: t.protein_g ?? 0,
      fat_g: t.fat_g ?? 0,
      carbs_g: t.carbs_g ?? 0,
    },
    source: source.data,
    stored: stored.data,
    loadFailed: source.isError || stored.isError,
  };
}
