import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buildCsv, buildRow, loadRecipes, SOURCE, type Recipe, type UsdaIngredient } from '../build-dishes';
import { validateFoods } from '../validate-foods';

const ALL = ['veg', 'egg', 'nonveg', 'jain'];
const usda = new Map<number, UsdaIngredient>([
  [1, { description: 'Test lentils', per100: { kcal: 300, protein: 20, fat: 2, carbs: 50, fiber: 10 }, tags: ALL }],
  [2, { description: 'Test oil', per100: { kcal: 884, protein: 0, fat: 100, carbs: 0, fiber: 0 }, tags: ALL }],
  [3, { description: 'Test egg', per100: { kcal: 143, protein: 12.6, fat: 9.5, carbs: 0.7, fiber: 0 }, tags: ['egg', 'nonveg'] }],
  [4, { description: 'Test onion', per100: { kcal: 40, protein: 1.1, fat: 0.1, carbs: 9.3, fiber: 1.7 }, tags: ['veg', 'egg', 'nonveg'] }],
]);

const dal: Recipe = {
  name: 'Test dal',
  name_hi: '',
  servings: 2,
  cooked_weight_g: 400,
  portions: { katori: 150 },
  ingredients: [
    { fdc_id: 1, name: 'Test lentils', grams: 100 },
    { fdc_id: 2, name: 'Test oil', grams: 10 },
  ],
};
const omelette: Recipe = {
  name: 'Test omelette',
  name_hi: '',
  servings: 1,
  cooked_weight_g: 120,
  portions: { piece: 120 },
  ingredients: [
    { fdc_id: 3, name: 'Test egg', grams: 100 },
    { fdc_id: 4, name: 'Test onion', grams: 50 },
  ],
};

describe('buildRow (numbers checked by hand)', () => {
  it('dal: total 388.4 kcal / 400 g -> 97 kcal; P 20/4=5; F 12/4=3; C 50/4=12.5; fibre 10/4=2.5', () => {
    expect(buildRow(dal, usda)).toEqual([
      'Test dal', '', '97', '5', '3', '12.5', '2.5', 'serving:200|katori:150', 'veg|egg|nonveg|jain', SOURCE, 'false',
    ]);
  });
  it('omelette: 163 kcal / 120 g -> 136; P 13.15/1.2=11; F 9.55/1.2=8; C 5.35/1.2=4.5; fibre 0.85/1.2=0.7; tags = intersection', () => {
    expect(buildRow(omelette, usda)).toEqual([
      'Test omelette', '', '136', '11', '8', '4.5', '0.7', 'serving:120|piece:120', 'egg|nonveg', SOURCE, 'false',
    ]);
  });
  it('never sets verified and the built CSV passes the validator', () => {
    const r = validateFoods(buildCsv([dal, omelette], usda));
    expect(r.errors).toEqual([]);
    expect(r.rows.every((x) => x.verified === 'false' && x.source === SOURCE)).toBe(true);
  });
  it('throws on an unknown fdc_id or a name that does not match USDA', () => {
    expect(() => buildRow({ ...dal, ingredients: [{ fdc_id: 99, name: 'x', grams: 1 }] }, usda)).toThrow('unknown fdc_id');
    expect(() => buildRow({ ...dal, ingredients: [{ fdc_id: 1, name: 'Wrong', grams: 1 }] }, usda)).toThrow('not "Wrong"');
  });
});

describe('full dish set (data/foods.csv, T-16 + T-16b)', () => {
  const csv = readFileSync('data/foods.csv', 'utf8');
  const res = validateFoods(csv);
  const norm = (s: string): string => s.trim().toLowerCase().replace(/\s+/g, ' ');

  it('has 150 + 201 dishes and every row passes the non-draft validator', () => {
    expect(res.errors).toEqual([]);
    expect(res.rows).toHaveLength(351);
    expect(loadRecipes('data/recipes')).toHaveLength(351);
  });
  it('has no duplicate normalized names (English or Hindi)', () => {
    const seen = new Set<string>();
    for (const r of res.rows) {
      for (const n of [r.name, r.name_hi]) {
        if (n === '') continue;
        expect(seen.has(norm(n)), `duplicate: ${n}`).toBe(false);
        seen.add(norm(n));
      }
    }
  });
  it('every row is Estimated and unverified', () => {
    expect(res.rows.every((x) => x.verified === 'false' && x.source === SOURCE)).toBe(true);
  });
  it('shakes have an ml portion', () => {
    const shakes = loadRecipes('data/recipes').filter((r) => ['Banana shake', 'Cold coffee', 'Protein shake with milk'].includes(r.name));
    expect(shakes).toHaveLength(3);
    for (const s of shakes) expect(Object.keys(s.portions)).toContain('ml');
    const row = res.rows.find((x) => x.name === 'Cold coffee');
    expect(row?.portions).toContain('ml:');
  });
});
