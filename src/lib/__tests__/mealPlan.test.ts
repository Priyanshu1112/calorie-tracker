import { describe, expect, it } from 'vitest';
import { allowedForDiet, generateDay, groceryList, mealShares, swapOptions } from '../mealPlan';
import type { DayPlan, PlanFood, PlanItem } from '../mealPlan';

const ALL = ['veg', 'egg', 'nonveg', 'jain'];
const MEALS_ALL: PlanFood['meals'] = ['breakfast', 'lunch', 'snacks', 'dinner'];
const mk = (
  id: string,
  per: [number, number, number, number],
  portion: [string, number] | null,
  meals: PlanFood['meals'],
  tags: string[] | null,
): PlanFood => ({
  kind: 'food',
  id,
  name: id,
  per100: { kcal: per[0], protein_g: per[1], fat_g: per[2], carbs_g: per[3] },
  portions: portion ? [{ unit: portion[0], grams: portion[1] }] : [],
  dietTags: tags,
  meals,
});
const roti = mk('roti', [300, 10, 5, 55], ['piece', 40], MEALS_ALL, ALL);
const dal = mk('dal', [120, 8, 3, 16], ['katori', 150], ['lunch', 'dinner'], ALL);
const paneer = mk('paneer', [265, 18, 21, 1], ['serving', 100], MEALS_ALL, ['veg', 'egg', 'nonveg']);
const chicken = mk('chicken', [165, 31, 4, 0], null, ['lunch', 'dinner'], ['nonveg']);
const bread = mk('bread', [265, 9, 3, 49], ['slice', 30], MEALS_ALL, ALL);
const target = { kcal: 2000, protein_g: 120, fat_g: 60, carbs_g: 240 };
const equal = { breakfast: 0.25, lunch: 0.25, snacks: 0.25, dinner: 0.25 };

describe('mealShares', () => {
  it('returns equal shares with no history', () => {
    expect(mealShares([])).toEqual(equal);
  });
  it('uses own shares from 7 days, zero for unused meals', () => {
    const h: { meal: 'lunch' | 'dinner'; kcal: number; date: string }[] = [];
    for (let d = 1; d <= 7; d++) {
      h.push({ meal: 'lunch', kcal: 500, date: `2026-01-0${d}` }, { meal: 'dinner', kcal: 500, date: `2026-01-0${d}` });
    }
    expect(mealShares(h)).toEqual({ breakfast: 0, lunch: 0.5, snacks: 0, dinner: 0.5 });
  });
  it('falls back to equal with 6 days and sums to 1 on uneven data', () => {
    const six = Array.from({ length: 6 }, (_, i) => ({ meal: 'lunch' as const, kcal: 500, date: `2026-01-0${i + 1}` }));
    expect(mealShares(six)).toEqual(equal);
    const seven = Array.from({ length: 7 }, (_, i) => [
      { meal: 'breakfast' as const, kcal: 100, date: `2026-01-0${i + 1}` },
      { meal: 'lunch' as const, kcal: 100, date: `2026-01-0${i + 1}` },
      { meal: 'dinner' as const, kcal: 100, date: `2026-01-0${i + 1}` },
    ]).flat();
    const s = mealShares(seven);
    expect(s.breakfast + s.lunch + s.snacks + s.dinner).toBeCloseTo(1, 10);
    expect(s.snacks).toBe(0);
  });
});

describe('allowedForDiet', () => {
  it('blocks chicken for veg, allows for nonveg', () => {
    expect(allowedForDiet(chicken, 'veg')).toBe(false);
    expect(allowedForDiet(chicken, 'nonveg')).toBe(true);
  });
  it('always allows user_food and recipe', () => {
    expect(allowedForDiet({ ...chicken, kind: 'user_food', dietTags: null }, 'veg')).toBe(true);
    expect(allowedForDiet({ ...chicken, kind: 'recipe', dietTags: ['nonveg'] }, 'jain')).toBe(true);
  });
  it('blocks a food with null tags', () => {
    expect(allowedForDiet({ ...roti, dietTags: null }, 'veg')).toBe(false);
  });
});

describe('generateDay', () => {
  const foods = [roti, dal, paneer, chicken, bread];
  const run = (seed: number, f: PlanFood[] = foods) => generateDay({ target, foods: f, diet: 'veg', shares: equal, seed });
  it('excludes disallowed foods, is deterministic, totals match items', () => {
    const p = run(0);
    expect(p.items.length).toBeGreaterThan(0);
    expect(p.items.some((i) => i.foodKey === 'food:chicken')).toBe(false);
    expect(run(0)).toEqual(p);
    expect(p.totals.kcal).toBe(Math.round(p.items.reduce((s, i) => s + i.kcal, 0)));
    for (const i of p.items) expect(i.grams).toBeGreaterThan(0);
  });
  it('varies with seed', () => {
    const base = [roti, dal, paneer, chicken];
    expect(run(1, base).items.map((i) => i.foodKey)).not.toEqual(run(0, base).items.map((i) => i.foodKey));
  });
  it('gives variety: 7 days with 8+ foods yield >= 4 distinct combinations per meal slot', () => {
    const extra = ['oats', 'idli', 'poha', 'rajma', 'curd', 'sprouts'].map((id, n) =>
      mk(id, [150 + n * 20, 6 + n, 3 + n, 25 + n * 3], ['serving', 100], MEALS_ALL, ALL),
    );
    const pool = [roti, dal, paneer, bread, ...extra];
    expect(pool.length).toBeGreaterThanOrEqual(8);
    const days = [0, 1, 2, 3, 4, 5, 6].map((seed) => run(seed, pool));
    for (const meal of ['breakfast', 'lunch', 'snacks', 'dinner'] as const) {
      const combos = new Set(days.map((d) => d.items.filter((i) => i.meal === meal).map((i) => i.foodKey).join('+')));
      expect(combos.size).toBeGreaterThanOrEqual(4);
    }
    expect(run(3, pool)).toEqual(run(3, pool));
  });
  it('snaps portion foods to half portions (roti multiple of 20 g)', () => {
    for (const seed of [0, 1, 2, 3]) {
      for (const i of run(seed).items.filter((x) => x.foodKey === 'food:roti')) expect(i.grams % 20).toBe(0);
    }
  });
  it('reports misses instead of changing the target when it cannot fit', () => {
    const t = { ...target, protein_g: 200 };
    const copy = { ...t };
    const p = generateDay({ target: t, foods: [roti], diet: 'veg', shares: equal, seed: 0 });
    expect(p.fits).toBe(false);
    expect(p.misses).toContain('protein');
    expect(t).toEqual(copy);
  });
  it('returns an empty non-fitting plan for empty foods or invalid target', () => {
    const p = run(0, []);
    expect(p.items).toEqual([]);
    expect(p.fits).toBe(false);
    expect(generateDay({ target: { ...target, kcal: 0 }, foods, diet: 'veg', shares: equal, seed: 0 }).fits).toBe(false);
  });
  it('skips meals with zero share and zero-kcal foods', () => {
    const zero: PlanFood = { ...dal, per100: { ...dal.per100, kcal: 0 } };
    const p = generateDay({
      target,
      foods: [roti, zero],
      diet: 'veg',
      shares: { breakfast: 0, lunch: 1, snacks: 0, dinner: 0 },
      seed: 0,
    });
    expect(new Set(p.items.map((i) => i.meal))).toEqual(new Set(['lunch']));
    expect(p.items.some((i) => i.foodKey === 'food:dal')).toBe(false);
  });
});

describe('swapOptions', () => {
  const item: PlanItem = {
    foodKey: 'food:roti',
    name: 'roti',
    meal: 'lunch',
    grams: 80,
    qty: 2,
    unit: 'piece',
    kcal: 240,
    protein_g: 8,
    fat_g: 4,
    carbs_g: 44,
  };
  const foods = [roti, dal, paneer, chicken, bread];
  it('keeps only equal-kcal options within 5 g protein', () => {
    const r = swapOptions({ item, foods, diet: 'veg' });
    expect(r.map((x) => x.foodKey)).toEqual(['food:bread']);
    expect(r[0]?.grams).toBe(90);
    expect(r[0]?.qty).toBe(3);
    expect(r[0]?.protein_g).toBe(8.1);
  });
  it('nonveg excludes chicken at 45 g protein but includes it when protein is close', () => {
    expect(swapOptions({ item, foods, diet: 'nonveg' }).map((x) => x.foodKey)).toEqual(['food:bread']);
    const r = swapOptions({ item: { ...item, protein_g: 45 }, foods: [chicken, bread], diet: 'nonveg' });
    expect(r[0]?.foodKey).toBe('food:chicken');
    expect(r[0]?.grams).toBe(150);
  });
  it('handles empty foods, zero limit and zero-kcal item', () => {
    expect(swapOptions({ item, foods: [], diet: 'veg' })).toEqual([]);
    expect(swapOptions({ item, foods, diet: 'veg', limit: 0 })).toEqual([]);
    expect(swapOptions({ item: { ...item, kcal: 0 }, foods, diet: 'veg' })).toEqual([]);
  });
});

describe('groceryList', () => {
  const day = (items: Partial<PlanItem>[]): DayPlan => ({
    items: items.map((i) => ({
      foodKey: 'food:dal',
      name: 'dal',
      meal: 'lunch',
      grams: 150,
      qty: 1,
      unit: 'katori',
      kcal: 0,
      protein_g: 0,
      fat_g: 0,
      carbs_g: 0,
      ...i,
    })),
    totals: { kcal: 0, protein_g: 0, fat_g: 0, carbs_g: 0 },
    fits: false,
    misses: [],
  });
  it('sums grams across days', () => {
    expect(groceryList([day([{}]), day([{}])], [dal])).toEqual([{ foodKey: 'food:dal', name: 'dal', grams: 300 }]);
  });
  it('expands recipes to ingredients', () => {
    const recipe: PlanFood = {
      ...roti,
      kind: 'recipe',
      id: 'khichdi',
      name: 'khichdi',
      ingredients: [
        { foodKey: 'food:rice', name: 'rice', gramsPer100: 40 },
        { foodKey: 'food:dal', name: 'dal', gramsPer100: 60 },
      ],
    };
    const r = groceryList([day([{ foodKey: 'recipe:khichdi', name: 'khichdi', grams: 200 }])], [recipe]);
    expect(r).toEqual([
      { foodKey: 'food:dal', name: 'dal', grams: 120 },
      { foodKey: 'food:rice', name: 'rice', grams: 80 },
    ]);
  });
  it('rounds up to the next 10 g and handles empty input', () => {
    expect(groceryList([day([{ grams: 83 }])], [dal])[0]?.grams).toBe(90);
    expect(groceryList([], [])).toEqual([]);
  });
});
