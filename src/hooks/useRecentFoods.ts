import { useQuery } from '@tanstack/react-query';
import { getFoodsByIds, getUserFoodsByIds } from '../api/foods';
import type { Food, UserFood } from '../api/foods';
import { listRecentLogs } from '../api/foodLogs';
import type { FoodLog } from '../api/foodLogs';
import type { FoodCandidate } from '../lib/foodSearch';
import {
  candidateFromFood,
  candidateFromUserFood,
  candidateKey,
  recentFoods,
} from '../lib/fastLog';

/** Loads the current data of foods by `kind:id` keys. Missing or deleted foods are left out. */
export async function loadCandidates(
  refs: readonly { kind: 'food' | 'user'; id: string }[],
): Promise<Map<string, FoodCandidate>> {
  const foodIds = [...new Set(refs.filter((r) => r.kind === 'food').map((r) => r.id))];
  const userIds = [...new Set(refs.filter((r) => r.kind === 'user').map((r) => r.id))];
  const [shared, own] = await Promise.all([getFoodsByIds(foodIds), getUserFoodsByIds(userIds)]);
  if (shared.error) throw shared.error;
  if (own.error) throw own.error;
  const out = new Map<string, FoodCandidate>();
  for (const f of (shared.data ?? []) as Food[]) {
    const c = candidateFromFood(f);
    out.set(candidateKey(c), c);
  }
  for (const f of (own.data ?? []) as UserFood[]) {
    const c = candidateFromUserFood(f);
    out.set(candidateKey(c), c);
  }
  return out;
}

export interface RecentItem {
  food: FoodCandidate;
  qty: number;
  unit: string;
}

/** The last 20 distinct foods the user logged, with the qty/unit they used last. */
export function useRecentFoods(enabled: boolean) {
  return useQuery({
    queryKey: ['recentFoods'],
    enabled,
    queryFn: async (): Promise<RecentItem[]> => {
      const { data, error } = await listRecentLogs();
      if (error) throw error;
      const recent = recentFoods(data as FoodLog[]);
      const foods = await loadCandidates(recent);
      const out: RecentItem[] = [];
      for (const r of recent) {
        const food = foods.get(`${r.kind}:${r.id}`);
        if (food) out.push({ food, qty: r.qty, unit: r.unit });
      }
      return out;
    },
  });
}
