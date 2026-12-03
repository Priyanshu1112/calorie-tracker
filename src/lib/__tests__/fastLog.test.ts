import { describe, expect, it } from 'vitest';
import {
  applyTemplateItems,
  candidateFromFood,
  candidateFromUserFood,
  copyLogs,
  energyGap,
  logsToTemplateItems,
  parseFavourites,
  recentFoods,
  toggleFavourite,
  validateCustomFood,
} from '../fastLog';
import type { LogLike } from '../fastLog';

const log = (over: Partial<LogLike>): LogLike => ({
  id: 'l',
  date: '2026-06-01',
  meal: 'lunch',
  food_id: 'f1',
  user_food_id: null,
  quick_kcal: null,
  name_snapshot: 'Dal',
  qty: 1,
  unit: 'katori',
  grams: 150,
  kcal: 132,
  protein_g: 7,
  fat_g: 3,
  carbs_g: 18,
  unverified: true,
  created_at: '2026-06-01T10:00:00Z',
  ...over,
});

describe('recentFoods', () => {
  it('returns distinct foods newest first with the latest qty/unit', () => {
    const r = recentFoods([
      log({ id: 'a', created_at: '2026-06-01T08:00:00Z', qty: 1 }),
      log({ id: 'b', created_at: '2026-06-02T08:00:00Z', qty: 2 }),
      log({
        id: 'c',
        created_at: '2026-06-01T09:00:00Z',
        food_id: 'f2',
        name_snapshot: 'Roti',
        unit: 'roti',
      }),
    ]);
    expect(r.map((x) => x.name)).toEqual(['Dal', 'Roti']);
    expect(r[0]).toMatchObject({ kind: 'food', id: 'f1', qty: 2, unit: 'katori' });
  });

  it('skips quick adds and caps at the limit', () => {
    const logs = [
      log({ id: 'q', food_id: null, quick_kcal: 200, name_snapshot: 'Quick add' }),
      ...Array.from({ length: 25 }, (_, i) =>
        log({
          id: `x${i}`,
          food_id: `f${i}`,
          name_snapshot: `Food ${i}`,
          created_at: `2026-06-01T10:${String(i).padStart(2, '0')}:00Z`,
        }),
      ),
    ];
    const r = recentFoods(logs);
    expect(r).toHaveLength(20);
    expect(r[0]?.name).toBe('Food 24');
    expect(r.some((x) => x.name === 'Quick add')).toBe(false);
  });

  it('keeps own foods as kind user', () => {
    const r = recentFoods([log({ food_id: null, user_food_id: 'u1' })]);
    expect(r[0]).toMatchObject({ kind: 'user', id: 'u1' });
  });
});

describe('copyLogs', () => {
  it('gives new ids and the new date, keeping values', () => {
    let n = 0;
    const out = copyLogs(
      [log({ id: 'a' }), log({ id: 'b', meal: 'dinner' })],
      '2026-06-02',
      () => `n${++n}`,
    );
    expect(out.map((o) => o.id)).toEqual(['n1', 'n2']);
    expect(out.every((o) => o.date === '2026-06-02')).toBe(true);
    expect(out[1]?.meal).toBe('dinner');
    expect(out[0]).toMatchObject({ kcal: 132, qty: 1, unit: 'katori', food_id: 'f1' });
  });
});

describe('templates', () => {
  it('skips quick adds when saving', () => {
    const items = logsToTemplateItems(
      [log({}), log({ food_id: null, quick_kcal: 100 })],
      't1',
      () => 'i',
    );
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({
      template_id: 't1',
      food_id: 'f1',
      qty: 1,
      unit: 'katori',
      grams: 150,
    });
  });

  it('applies items with recomputed nutrition and counts skipped ones', () => {
    const dal = candidateFromFood({
      id: 'f1',
      name: 'Dal',
      name_hi: null,
      kcal_100g: 88,
      protein_100g: 5,
      fat_100g: 2,
      carbs_100g: 12,
      portions: [{ unit: 'katori', grams: 150 }],
      verified: false,
      source: 'Estimated: x',
    });
    const foods = new Map([['food:f1', dal]]);
    const { logs, skipped } = applyTemplateItems(
      [
        { food_id: 'f1', user_food_id: null, qty: 1.5, unit: 'katori', grams: 225 },
        { food_id: 'gone', user_food_id: null, qty: 1, unit: 'g', grams: 100 },
        { food_id: 'f1', user_food_id: null, qty: 1, unit: 'roti', grams: 40 },
      ],
      foods,
      'dinner',
      '2026-06-03',
      () => 'new',
    );
    expect(skipped).toBe(2);
    expect(logs).toHaveLength(1);
    // 1.5 katori x 150 g = 225 g x 0.88 = 198 kcal
    expect(logs[0]).toMatchObject({
      meal: 'dinner',
      date: '2026-06-03',
      grams: 225,
      kcal: 198,
      unverified: true,
    });
  });

  it('marks own foods unverified', () => {
    const own = candidateFromUserFood({
      id: 'u1',
      name: 'Mine',
      name_hi: null,
      kcal_100g: 100,
      protein_100g: 10,
      fat_100g: 1,
      carbs_100g: 12,
      portions: [],
    });
    const { logs } = applyTemplateItems(
      [{ food_id: null, user_food_id: 'u1', qty: 100, unit: 'g', grams: 100 }],
      new Map([['user:u1', own]]),
      'lunch',
      '2026-06-03',
      () => 'x',
    );
    expect(logs[0]).toMatchObject({
      user_food_id: 'u1',
      food_id: null,
      unverified: true,
      kcal: 100,
    });
  });
});

describe('favourites', () => {
  it('parses safely', () => {
    expect(parseFavourites(null)).toEqual([]);
    expect(parseFavourites('not json')).toEqual([]);
    expect(parseFavourites('{"a":1}')).toEqual([]);
    expect(parseFavourites('["a",3,"b"]')).toEqual(['a', 'b']);
  });
  it('toggles', () => {
    expect(toggleFavourite(['a'], 'b')).toEqual(['a', 'b']);
    expect(toggleFavourite(['a', 'b'], 'a')).toEqual(['b']);
  });
});

describe('validateCustomFood', () => {
  const ok = {
    name: 'Paneer',
    kcal_100g: 265,
    protein_100g: 18,
    fat_100g: 20,
    carbs_100g: 1.2,
    portions: [],
  };
  it('energyGap uses 4/4/9', () => {
    // 4*18 + 9*20 + 4*1.2 = 256.8 vs 265
    expect(energyGap(265, 18, 20, 1.2)).toBeCloseTo(8.2 / 265, 5);
  });
  it('accepts matching numbers', () => {
    expect(validateCustomFood(ok)).toEqual({ errors: {}, warning: null });
  });
  it('rejects bad ranges and empty name', () => {
    const r = validateCustomFood({ ...ok, name: ' ', kcal_100g: 901, protein_100g: -1 });
    expect(Object.keys(r.errors).sort()).toEqual(['kcal_100g', 'name', 'protein_100g']);
  });
  it('rejects empty numbers', () => {
    expect(validateCustomFood({ ...ok, fat_100g: null }).errors.fat_100g).toBeDefined();
  });
  it('warns above 20 % and errors above 35 %', () => {
    const base = { ...ok, protein_100g: 10, fat_100g: 0, carbs_100g: 10 }; // calc = 80
    expect(validateCustomFood({ ...base, kcal_100g: 100 }).warning).toBeNull(); // gap 0.2
    expect(validateCustomFood({ ...base, kcal_100g: 105 }).warning).not.toBeNull(); // 0.238
    expect(validateCustomFood({ ...base, kcal_100g: 130 }).errors.energy).toBeDefined(); // 0.385
  });
});
