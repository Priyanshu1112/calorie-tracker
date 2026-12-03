import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { listRecipeItems, listRecipes, saveRecipe, softDeleteRecipe } from '../api/recipes';
import type { Recipe, RecipeItem, SaveRecipeInput } from '../api/recipes';
import { softDeleteUserFood } from '../api/foods';
import type { DraftItem } from '../lib/recipeBuilder';
import { loadCandidates } from './useRecentFoods';

const KEY = ['recipes'] as const;

export function useRecipes() {
  return useQuery({
    queryKey: KEY,
    queryFn: async (): Promise<Recipe[]> => {
      const { data, error } = await listRecipes();
      if (error) throw error;
      return data as Recipe[];
    },
  });
}

/** The ingredients of one recipe with their current food data. Foods that are gone are `null`. */
export function useRecipeItems(recipeId: string | null) {
  return useQuery({
    queryKey: [...KEY, 'items', recipeId],
    enabled: recipeId !== null,
    // The editor copies these into local state once; do not refetch under the user's hands.
    staleTime: Infinity,
    gcTime: 0,
    queryFn: async (): Promise<{ item: RecipeItem; food: DraftItem['food'] | null }[]> => {
      const { data, error } = await listRecipeItems(recipeId as string);
      if (error) throw error;
      const items = data as RecipeItem[];
      const foods = await loadCandidates(
        items.map((i) =>
          i.food_id !== null
            ? { kind: 'food' as const, id: i.food_id }
            : { kind: 'user' as const, id: i.user_food_id ?? '' },
        ),
      );
      return items.map((item) => ({
        item,
        food:
          foods.get(item.food_id !== null ? `food:${item.food_id}` : `user:${item.user_food_id}`) ??
          null,
      }));
    },
  });
}

export function useRecipeMutations() {
  const qc = useQueryClient();
  const settle = () => {
    void qc.invalidateQueries({ queryKey: KEY });
    void qc.invalidateQueries({ queryKey: ['userFoods'] });
    void qc.invalidateQueries({ queryKey: ['foodSearch'] });
    void qc.invalidateQueries({ queryKey: ['recentFoods'] });
  };

  const save = useMutation({
    mutationFn: async (input: SaveRecipeInput) => {
      const { error } = await saveRecipe(input);
      if (error) throw error;
    },
    onSettled: settle,
  });

  // Deleting a recipe also hides its food from search. Old logs keep their snapshot.
  const remove = useMutation({
    mutationFn: async (r: Pick<Recipe, 'id' | 'user_food_id'>) => {
      const a = await softDeleteRecipe(r.id);
      if (a.error) throw a.error;
      if (r.user_food_id !== null) {
        const b = await softDeleteUserFood(r.user_food_id);
        if (b.error) throw b.error;
      }
    },
    onSettled: settle,
  });

  return { save, remove };
}
