import { describe, expect, it } from 'vitest';
import type { Food, UserFood } from '../../api/foods';
import type { Recipe } from '../../api/recipes';
import { buildPlanSource, groceryText, hasEnoughFoods, planLogRow } from '../planBuild';

const userFood = (id: string, name: string, recipeId: string | null = null) =>
  ({
    id,
    name,
    kcal_100g: 100,
    protein_100g: 5,
    fat_100g: 2,
    carbs_100g: 15,
    portions: [{ unit: 'serving', grams: 200 }],
    recipe_id: recipeId,
  }) as unknown as UserFood;

const recipe = {
  id: 'r1',
  name: 'Dal recipe',
  user_food_id: 'uf-r',
  cooked_weight_g: 400,
} as Recipe;

describe('buildPlanSource', () => {
  it('lists a recipe once (not also as its linked user food) with ingredients per 100 g', () => {
    const src = buildPlanSource({
      logs: [
        { date: '2026-12-01', meal: 'breakfast', kcal: 300, food_id: null, user_food_id: 'uf-r' },
      ],
      foods: [{ id: 'f1', name: 'Toor dal' } as Food],
      userFoods: [userFood('uf-a', 'Roti'), userFood('uf-r', 'Dal recipe', 'r1')],
      recipes: [recipe],
      recipeItems: [{ recipe_id: 'r1', food_id: 'f1', user_food_id: null, grams: 100 }],
    });
    expect(src.foods.map((f) => `${f.kind}:${f.id}`).sort()).toEqual([
      'recipe:r1',
      'user_food:uf-a',
    ]);
    const r = src.foods.find((f) => f.kind === 'recipe');
    expect(r?.meals).toEqual(['breakfast', 'lunch', 'dinner']);
    expect(r?.ingredients).toEqual([{ foodKey: 'food:f1', name: 'Toor dal', gramsPer100: 25 }]);
    expect(src.meta['recipe:r1']?.userFoodId).toBe('uf-r');
    expect(src.history).toEqual([{ meal: 'breakfast', kcal: 300, date: '2026-12-01' }]);
  });
});

describe('hasEnoughFoods', () => {
  const shares = { breakfast: 0.5, lunch: 0.5, snacks: 0, dinner: 0 };
  const food = (id: string, meals: ('breakfast' | 'lunch')[]) => ({
    kind: 'user_food' as const,
    id,
    name: id,
    per100: { kcal: 100, protein_g: 5, fat_g: 1, carbs_g: 10 },
    portions: [],
    dietTags: null,
    meals,
  });
  it('needs 2 foods for each meal with a share, ignores meals with share 0', () => {
    expect(
      hasEnoughFoods(
        [food('a', ['breakfast', 'lunch']), food('b', ['breakfast', 'lunch'])],
        shares,
        'veg',
      ),
    ).toBe(true);
    expect(
      hasEnoughFoods([food('a', ['breakfast', 'lunch']), food('b', ['breakfast'])], shares, 'veg'),
    ).toBe(false);
  });
});

describe('planLogRow', () => {
  it('recomputes the snapshot from the food and logs a recipe via its linked user food', () => {
    const src = buildPlanSource({
      logs: [],
      foods: [],
      userFoods: [userFood('uf-r', 'Dal recipe', 'r1')],
      recipes: [recipe],
      recipeItems: [],
    });
    const food = src.foods[0];
    const row = planLogRow({
      item: {
        foodKey: 'recipe:r1',
        name: 'Dal recipe',
        meal: 'dinner',
        grams: 200,
        qty: 1,
        unit: 'serving',
        kcal: 100,
        protein_g: 5,
        fat_g: 2,
        carbs_g: 15,
      },
      food,
      meta: src.meta['recipe:r1'],
      date: '2026-12-09',
      id: 'log-1',
    });
    expect(row).toMatchObject({
      id: 'log-1',
      date: '2026-12-09',
      food_id: null,
      user_food_id: 'uf-r',
      grams: 200,
      kcal: 200,
      unverified: true,
    });
  });
  it('is null when the food is gone', () => {
    expect(
      planLogRow({
        item: {
          foodKey: 'food:x',
          name: 'x',
          meal: 'lunch',
          grams: 1,
          qty: 1,
          unit: 'g',
          kcal: 1,
          protein_g: 0,
          fat_g: 0,
          carbs_g: 0,
        },
        food: undefined,
        meta: undefined,
        date: '2026-12-09',
        id: 'a',
      }),
    ).toBeNull();
  });
});

describe('groceryText', () => {
  it('one line per food', () => {
    expect(
      groceryText([
        { name: 'Rice', grams: 800 },
        { name: 'Dal', grams: 150 },
      ]),
    ).toBe('Rice — 800 g\nDal — 150 g');
  });
});
