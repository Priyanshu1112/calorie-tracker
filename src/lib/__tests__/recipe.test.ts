import { describe, expect, it } from 'vitest';
import { recipeNutrition, recipePortions } from '../recipe';

const m = (kcal: number) => ({ kcal, protein: 0, fat: 0, carbs: 0, fiber: 0 });
const items = [
  { grams: 100, per100: m(343) }, // toor dal
  { grams: 400, per100: m(0) }, // water
  { grams: 13, per100: m(900) }, // ghee
];

describe('recipeNutrition', () => {
  it('dal: total 460 kcal, 115 per serving over 4 servings', () => {
    const r = recipeNutrition({ items, servings: 4, cookedWeightG: null });
    expect(r.total.kcal).toBe(460);
    expect(r.perServing.kcal).toBe(115);
  });
  it('cooked weight 450 g gives 102 kcal/100 g', () => {
    const r = recipeNutrition({ items, servings: 4, cookedWeightG: 450 });
    expect(r.per100g.kcal).toBe(102);
    expect(r.servingGrams).toBe(112.5);
  });
  it('no cooked weight uses 513 g, 90 kcal/100 g', () => {
    const r = recipeNutrition({ items, servings: 4, cookedWeightG: null });
    expect(r.per100g.kcal).toBe(90);
    expect(r.servingGrams).toBe(128.25);
  });
  it('macros round to 1 decimal', () => {
    const r = recipeNutrition({
      items: [{ grams: 150, per100: { kcal: 100, protein: 7.77, fat: 1.11, carbs: 20.05, fiber: 3.33 } }],
      servings: 1,
      cookedWeightG: null,
    });
    expect(r.total).toEqual({ kcal: 150, protein: 11.7, fat: 1.7, carbs: 30.1, fiber: 5 });
  });
  it('zero or negative servings throw', () => {
    expect(() => recipeNutrition({ items, servings: 0, cookedWeightG: null })).toThrow();
    expect(() => recipeNutrition({ items, servings: -1, cookedWeightG: null })).toThrow();
  });
  it('invalid cooked weight or empty recipe throws', () => {
    expect(() => recipeNutrition({ items, servings: 2, cookedWeightG: 0 })).toThrow();
    expect(() => recipeNutrition({ items: [], servings: 2, cookedWeightG: null })).toThrow();
  });
});

describe('recipePortions', () => {
  it('one serving portion', () => expect(recipePortions(115)).toEqual([{ unit: 'serving', grams: 115 }]));
});
