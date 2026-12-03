import { describe, expect, it } from 'vitest';
import { join } from 'node:path';
import { convert, dietTags, energyError, mapPortions, readCsv, toSql } from '../import-usda';

const dir = join(__dirname, '..', '__fixtures__', 'usda');
const load = () =>
  convert({
    food: readCsv(join(dir, 'food.csv')),
    category: readCsv(join(dir, 'food_category.csv')),
    nutrient: readCsv(join(dir, 'food_nutrient.csv')),
    portion: readCsv(join(dir, 'food_portion.csv')),
    measureUnit: readCsv(join(dir, 'measure_unit.csv')),
  });

describe('convert', () => {
  const { foods, counts } = load();
  const byId = (id: number) => foods.find((f) => f.fdcId === id);

  it('counts every stage', () => {
    expect(counts).toEqual({ read: 9, skippedCategory: 1, skippedNutrients: 1, skippedEnergy: 1, written: 6 });
  });
  it('skips excluded categories', () => expect(byId(6)).toBeUndefined());
  it('skips foods missing a required nutrient', () => expect(byId(7)).toBeUndefined());
  it('skips foods failing the energy check', () => expect(byId(9)).toBeUndefined());
  it('keeps nutrients per 100 g with fiber', () => {
    expect(byId(3)).toMatchObject({ kcal: 58, protein: 2.1, fat: 0.1, carbs: 12.4, fiber: 2.1 });
    expect(byId(5)?.fiber).toBeNull();
  });
});

describe('mapPortions', () => {
  const { foods } = load();
  const egg = foods.find((f) => f.fdcId === 2);
  it('maps tbsp/cup/piece with grams per 1 unit (amount 2 -> divided)', () => {
    expect(egg?.portions).toEqual([
      { unit: 'piece', grams: 50 },
      { unit: 'tbsp', grams: 15 },
      { unit: 'cup', grams: 243 },
    ]);
  });
  it('first match wins per unit and unmatched text is skipped', () => {
    expect(foods.find((f) => f.fdcId === 3)?.portions).toEqual([{ unit: 'piece', grams: 173 }]);
  });
  it('ignores zero or invalid weights', () => {
    const units = new Map([['1', 'cup']]);
    expect(mapPortions([{ measure_unit_id: '1', amount: '1', gram_weight: '0', modifier: '', portion_description: '' }], units)).toEqual([]);
  });
});

describe('dietTags', () => {
  it('chicken is nonveg', () => expect(dietTags('Chicken, breast, raw', 'Poultry Products')).toEqual(['nonveg']));
  it('egg is egg|nonveg', () => expect(dietTags('Egg, whole, raw, fresh', 'Dairy and Egg Products')).toEqual(['egg', 'nonveg']));
  it('potato is veg|egg|nonveg', () =>
    expect(dietTags('Potatoes, raw', 'Vegetables and Vegetable Products')).toEqual(['veg', 'egg', 'nonveg']));
  it('rice is open to all', () => expect(dietTags('Rice, white', 'Cereal Grains and Pasta')).toEqual(['veg', 'egg', 'nonveg', 'jain']));
  it('lard is nonveg', () => expect(dietTags('Lard', 'Fats and Oils')).toEqual(['nonveg']));
  it('chicken broth is nonveg, vegetable broth is not', () => {
    expect(dietTags('Soup, chicken broth, canned', 'Soups, Sauces, and Gravies')).toEqual(['nonveg']);
    expect(dietTags('Beef stock, home-prepared', 'Soups, Sauces, and Gravies')).toEqual(['nonveg']);
    expect(dietTags('Vegetable broth', 'Soups, Sauces, and Gravies')).toEqual(['veg', 'egg', 'nonveg', 'jain']);
  });
  it('whole-word match only (eggplant, hamburger are not matched)', () => {
    expect(dietTags('Eggplant, raw', 'Vegetables and Vegetable Products')).toEqual(['veg', 'egg', 'nonveg', 'jain']);
    expect(dietTags('Chamomile', 'Beverages')).toEqual(['veg', 'egg', 'nonveg', 'jain']);
  });
});

describe('energyError', () => {
  it('accepts consistent values', () => expect(energyError(120, 22.5, 2.6, 0)).toBe(false));
  it('flags more than 35% off', () => expect(energyError(500, 1, 1, 1)).toBe(true));
  it('flags kcal above the DB limit of 900', () => expect(energyError(902, 0, 100, 0)).toBe(true));
  it('handles zero kcal', () => {
    expect(energyError(0, 0, 0, 0)).toBe(false);
    expect(energyError(0, 5, 0, 0)).toBe(true);
  });
});

describe('toSql', () => {
  const food = { fdcId: 8, name: "Milk, cow's, whole", kcal: 61, protein: 3.2, fat: 3.3, carbs: 4.8, fiber: null, portions: [], dietTags: ['veg'] };
  it('doubles single quotes and sets source columns', () => {
    const sql = toSql([food]);
    expect(sql).toContain("'Milk, cow''s, whole'");
    expect(sql).toContain("'USDA FoodData Central SR Legacy ' || 8, 'usda', 8, true");
    expect(sql).toContain('on conflict (usda_fdc_id) do nothing;');
  });
  it('batches rows', () => {
    const sql = toSql([food, { ...food, fdcId: 9 }, { ...food, fdcId: 10 }], 2);
    expect(sql.match(/insert into public\.foods/g)).toHaveLength(2);
  });
});
