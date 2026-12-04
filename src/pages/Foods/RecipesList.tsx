import { useState } from 'react';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { useToast } from '../../components/Toast';
import { useRecipeMutations, useRecipes } from '../../hooks/useRecipes';
import { useUserFoods } from '../../hooks/useUserFoods';
import type { Recipe } from '../../api/recipes';
import { parsePortions } from '../../lib/foodSearch';
import { ShareRecipeSheet } from './ShareRecipeSheet';

export function RecipesList({
  hideKcal,
  onOpen,
  onNew,
}: {
  hideKcal: boolean;
  onOpen: (recipe: Recipe) => void;
  onNew: () => void;
}) {
  const toast = useToast();
  const recipes = useRecipes();
  const foods = useUserFoods();
  const { remove } = useRecipeMutations();
  const [sharing, setSharing] = useState<Recipe | null>(null);

  const perServingKcal = (r: Recipe): number | null => {
    const f = (foods.data ?? []).find((x) => x.id === r.user_food_id);
    const serving = f ? parsePortions(f.portions).find((p) => p.unit === 'serving') : undefined;
    return f && serving ? Math.round((f.kcal_100g * serving.grams) / 100) : null;
  };

  return (
    <Card aria-label="My recipes" role="region" className="flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <h2 className="text-xl">My recipes</h2>
        <Button variant="secondary" onClick={onNew}>
          New recipe
        </Button>
      </div>
      {recipes.isError && <p className="text-danger">Couldn't load. Check internet and refresh.</p>}
      {recipes.data && recipes.data.length === 0 && (
        <p className="text-sm text-muted dark:text-muted-dark">
          Build a dish from its ingredients. It then shows up in food search as a recipe.
        </p>
      )}
      <ul aria-label="Recipe list">
        {(recipes.data ?? []).map((r) => {
          const kcal = hideKcal ? null : perServingKcal(r);
          return (
            <li
              key={r.id}
              className="flex items-center justify-between gap-2 border-t border-muted/20 first:border-t-0"
            >
              <button
                type="button"
                onClick={() => onOpen(r)}
                className="flex min-h-[44px] min-w-0 flex-1 flex-col justify-center text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
              >
                <span className="break-words">{r.name}</span>
                <span className="text-sm tabular-nums text-muted dark:text-muted-dark">
                  {r.servings} {r.servings === 1 ? 'serving' : 'servings'}
                  {kcal !== null && ` · ${kcal} kcal each`}
                </span>
              </button>
              <Button
                variant="ghost"
                aria-label={`Share recipe ${r.name}`}
                onClick={() => setSharing(r)}
              >
                Share
              </Button>
              <Button
                variant="ghost"
                aria-label={`Delete recipe ${r.name}`}
                onClick={() =>
                  remove.mutate(r, {
                    onError: () =>
                      toast.show("Couldn't delete. Check internet and try again.", 'error'),
                  })
                }
              >
                ✕
              </Button>
            </li>
          );
        })}
      </ul>
      <ShareRecipeSheet recipe={sharing} onClose={() => setSharing(null)} />
    </Card>
  );
}
