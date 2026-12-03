import { describe, expect, it } from 'vitest';
import type { FoodCandidate } from '../foodSearch';
import {
  draftNutrition,
  hasOilItem,
  isOilName,
  parseCookedWeight,
  recipeFoodRow,
  saveState,
} from '../recipeBuilder';
import type { DraftItem } from '../recipeBuilder';

const food = (name: string, kcal: number): FoodCandidate => ({
  kind: 'food',
  id: name,
  name,
  name_hi: null,
  per100: { kcal, protein_g: 0, fat_g: 0, carbs_g: 0 },
  portions: [],
  verified: true,
});
const item = (name: string, kcal: number, grams: number): DraftItem => ({
  id: name,
  food: food(name, kcal),
  qty: grams,
  unit: 'g',
  grams,
});

// Known values: dal recipe from recipe.test.ts (100 g dal 343, 400 g water, 13 g ghee 900).
const dal = [item('Toor dal', 343, 100), item('Water', 0, 400), item('Ghee', 900, 13)];

describe('oil detection', () => {
  it('matches whole words only', () => {
    expect(isOilName('Mustard oil')).toBe(true);
    expect(isOilName('Ghee')).toBe(true);
    expect(isOilName('Butter, salted')).toBe(true);
    expect(isOilName('Buttermilk')).toBe(false);
    expect(isOilName('Boiled egg')).toBe(false);
  });
  it('finds an oil ingredient in the list', () => {
    expect(hasOilItem(dal)).toBe(true);
    expect(hasOilItem([item('Potato', 77, 200)])).toBe(false);
  });
});

describe('draftNutrition', () => {
  it('matches recipeNutrition for the dal fixture (460 kcal, 115 per serving)', () => {
    const n = draftNutrition(dal, 4, null);
    expect(n?.total.kcal).toBe(460);
    expect(n?.perServing.kcal).toBe(115);
    expect(n?.per100g.kcal).toBe(90);
  });
  it('is null without ingredients', () => {
    expect(draftNutrition([], 2, null)).toBeNull();
  });
});

describe('recipeFoodRow', () => {
  it('one serving of the saved food equals the per-serving values', () => {
    const n = draftNutrition(dal, 4, null);
    if (!n) throw new Error('no nutrition');
    const row = recipeFoodRow('id', ' Dal ', n);
    expect(row.name).toBe('Dal');
    expect(row.portions).toEqual([{ unit: 'serving', grams: 128.25 }]);
    expect(Math.round((row.kcal_100g * 128.25) / 100)).toBe(n.perServing.kcal);
  });
});

describe('parseCookedWeight', () => {
  it('empty is valid and null', () =>
    expect(parseCookedWeight('  ')).toEqual({ value: null, valid: true }));
  it('a number is kept', () =>
    expect(parseCookedWeight('450')).toEqual({ value: 450, valid: true }));
  it('zero, negative and text are invalid', () => {
    expect(parseCookedWeight('0').valid).toBe(false);
    expect(parseCookedWeight('-5').valid).toBe(false);
    expect(parseCookedWeight('abc').valid).toBe(false);
  });
});

describe('saveState', () => {
  const nutrition = draftNutrition(dal, 4, null);
  const base = { name: 'Dal', items: dal, oilAnswered: true, cookedWeightValid: true, nutrition };
  it('can save when name, ingredient and oil answer are present', () => {
    expect(saveState(base).canSave).toBe(true);
  });
  it('blocks without name, ingredients or oil answer', () => {
    expect(saveState({ ...base, name: '  ' }).canSave).toBe(false);
    expect(saveState({ ...base, items: [], nutrition: null }).canSave).toBe(false);
    expect(saveState({ ...base, oilAnswered: false }).canSave).toBe(false);
  });
  it('blocks a cooked weight so low that the food would exceed 900 kcal/100 g', () => {
    const dense = draftNutrition(dal, 4, 40);
    expect(saveState({ ...base, nutrition: dense }).problem).toBe('too_dense');
    expect(saveState({ ...base, nutrition: dense }).canSave).toBe(false);
  });
});
