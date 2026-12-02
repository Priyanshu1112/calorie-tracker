import { describe, expect, it } from 'vitest';
import { UNITS, availableUnits, nutritionFor, toGrams } from '../units';

const portions = [
  { unit: 'katori', grams: 150 },
  { unit: 'roti', grams: 40 },
  { unit: 'ml', grams: 1.03 },
];

describe('UNITS', () => {
  it('lists the supported units', () => {
    expect([...UNITS]).toEqual(['g', 'ml', 'katori', 'roti', 'piece', 'tbsp', 'cup', 'serving']);
  });
});

describe('toGrams', () => {
  it('g returns qty', () => expect(toGrams({ qty: 80, unit: 'g', portions: [] })).toBe(80));
  it('katori 150 g x 1.5 = 225', () => expect(toGrams({ qty: 1.5, unit: 'katori', portions })).toBe(225));
  it('roti 40 g x 2 = 80', () => expect(toGrams({ qty: 2, unit: 'roti', portions })).toBe(80));
  it('ml with portion 1.03 x 200 = 206', () =>
    expect(toGrams({ qty: 200, unit: 'ml', portions })).toBeCloseTo(206, 9));
  it('ml without portion is null', () =>
    expect(toGrams({ qty: 200, unit: 'ml', portions: [{ unit: 'roti', grams: 40 }] })).toBeNull());
  it('unknown unit is null', () => expect(toGrams({ qty: 1, unit: 'bucket', portions })).toBeNull());
  it('zero qty is 0', () => expect(toGrams({ qty: 0, unit: 'katori', portions })).toBe(0));
  it('invalid qty is null', () => expect(toGrams({ qty: Number.NaN, unit: 'g', portions })).toBeNull());
});

describe('nutritionFor', () => {
  const per100 = { kcal: 116, protein_g: 4.04, fat_g: 1.26, carbs_g: 22.5 };
  it('225 g of 116 kcal/100g = 261 kcal', () => {
    const n = nutritionFor({ grams: 225, per100 });
    expect(n.kcal).toBe(261);
    expect(n.protein_g).toBe(9.1);
    expect(n.fat_g).toBe(2.8);
    expect(n.carbs_g).toBe(50.6);
  });
  it('zero grams gives zeros', () =>
    expect(nutritionFor({ grams: 0, per100 })).toEqual({ kcal: 0, protein_g: 0, fat_g: 0, carbs_g: 0 }));
});

describe('serving unit', () => {
  const sp = [{ unit: 'serving', grams: 115 }];
  it('serving is a unit', () => expect(UNITS).toContain('serving'));
  it('2 servings x 115 g = 230', () => expect(toGrams({ qty: 2, unit: 'serving', portions: sp })).toBe(230));
  it('serving without portion is null', () => expect(toGrams({ qty: 1, unit: 'serving', portions })).toBeNull());
  it('availableUnits lists serving when present', () => expect(availableUnits(sp)).toEqual(['g', 'serving']));
});

describe('availableUnits', () => {
  it('always has g', () => expect(availableUnits([])).toEqual(['g']));
  it('includes present portions only', () =>
    expect(availableUnits([{ unit: 'roti', grams: 40 }, { unit: 'katori', grams: 150 }])).toEqual(['g', 'katori', 'roti']));
  it('ml absent when no ml portion', () => expect(availableUnits([{ unit: 'cup', grams: 240 }])).not.toContain('ml'));
  it('ml present with portion', () => expect(availableUnits(portions)).toContain('ml'));
});
