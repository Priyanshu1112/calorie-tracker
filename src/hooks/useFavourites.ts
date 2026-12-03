import { useCallback, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import type { FoodCandidate } from '../lib/foodSearch';
import { candidateKey, parseFavourites, toggleFavourite } from '../lib/fastLog';
import { loadCandidates } from './useRecentFoods';

// Favourites are a convenience only: a list of `kind:id` keys in localStorage, per user. If storage
// is blocked or cleared the list is simply empty (no schema change, no error shown).
const storageKey = (userId: string) => `pc_favourites_${userId}`;

function read(userId: string): string[] {
  try {
    return parseFavourites(localStorage.getItem(storageKey(userId)));
  } catch {
    return [];
  }
}

export function useFavourites(userId: string) {
  const [keys, setKeys] = useState<string[]>(() => read(userId));

  const toggle = useCallback(
    (food: Pick<FoodCandidate, 'kind' | 'id'>) => {
      setKeys((prev) => {
        const next = toggleFavourite(prev, candidateKey(food));
        try {
          localStorage.setItem(storageKey(userId), JSON.stringify(next));
        } catch {
          // storage unavailable: the star still works for this visit
        }
        return next;
      });
    },
    [userId],
  );

  const isFavourite = useCallback(
    (food: Pick<FoodCandidate, 'kind' | 'id'>) => keys.includes(candidateKey(food)),
    [keys],
  );

  return { keys, toggle, isFavourite };
}

/** The favourite foods as candidates (missing foods are left out). */
export function useFavouriteFoods(keys: readonly string[], enabled: boolean) {
  return useQuery({
    queryKey: ['favouriteFoods', [...keys].sort().join(',')],
    enabled,
    queryFn: async (): Promise<FoodCandidate[]> => {
      const refs = keys.flatMap((k): { kind: 'food' | 'user'; id: string }[] => {
        const [kind, id] = k.split(':');
        if (kind === 'food' && id) return [{ kind, id }];
        if (kind === 'user' && id) return [{ kind, id }];
        return [];
      });
      const map = await loadCandidates(refs);
      return refs.flatMap((r) => {
        const c = map.get(`${r.kind}:${r.id}`);
        return c ? [c] : [];
      });
    },
  });
}
