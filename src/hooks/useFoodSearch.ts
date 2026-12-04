import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { searchFoods, searchUserFoods } from '../api/foods';
import type { UserFood } from '../api/foods';
import { candidateFromFood, candidateFromUserFood } from '../lib/fastLog';
import { searchWords, toPrefixQuery } from '../lib/foodSearch';
import type { FoodCandidate } from '../lib/foodSearch';

export const SEARCH_DEBOUNCE_MS = 250;

export function useDebounced(value: string, ms: number): string {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = window.setTimeout(() => setDebounced(value), ms);
    return () => window.clearTimeout(t);
  }, [value, ms]);
  return debounced;
}

/**
 * Debounced search of `user_foods` (always shown) and `foods` (only rows tagged for `dietType`).
 * The user's own foods come first, then shared foods ranked by the API.
 */
export function useFoodSearch(text: string, dietType: string) {
  const debounced = useDebounced(text, SEARCH_DEBOUNCE_MS);
  const prefix = toPrefixQuery(debounced);
  const query = useQuery({
    queryKey: ['foodSearch', debounced, dietType],
    enabled: prefix !== null,
    queryFn: async (): Promise<FoodCandidate[]> => {
      const [mine, shared] = await Promise.all([
        searchUserFoods(searchWords(debounced)),
        searchFoods(prefix as string, dietType),
      ]);
      if (mine.error) throw mine.error;
      if (shared.error) throw shared.error;
      const own = ((mine.data ?? []) as UserFood[]).map(candidateFromUserFood);
      const common = (shared.data ?? []).map(candidateFromFood);
      return [...own, ...common];
    },
  });
  return {
    results: prefix === null ? [] : (query.data ?? []),
    searching: prefix !== null && (debounced !== text || query.isFetching),
    isError: query.isError,
    hasQuery: prefix !== null,
  };
}
