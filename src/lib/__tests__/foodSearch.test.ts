import { describe, expect, it } from 'vitest';
import {
  dayTotals,
  entryNutrition,
  matchesDiet,
  parsePortions,
  scaleLog,
  searchWords,
  toPrefixQuery,
} from '../foodSearch';

describe('dayTotals', () => {
  it('sums kcal and macros', () => {
    const t = dayTotals([
      { kcal: 198, protein_g: 9, fat_g: 6.5, carbs_g: 27.7 },
      { kcal: 100, protein_g: 1.5, fat_g: 0.5, carbs_g: 20 },
    ]);
    expect(t.kcal).toBe(298);
    expect(t.protein_g).toBeCloseTo(10.5, 6);
    expect(t.fat_g).toBeCloseTo(7, 6);
    expect(t.carbs_g).toBeCloseTo(47.7, 6);
  });
  it('is zero for no logs', () => {
    expect(dayTotals([])).toEqual({ kcal: 0, protein_g: 0, fat_g: 0, carbs_g: 0 });
  });
});

describe('matchesDiet', () => {
  it('keeps foods whose tags contain the diet type', () => {
    expect(matchesDiet(['veg', 'egg', 'nonveg'], 'veg')).toBe(true);
    expect(matchesDiet(['nonveg'], 'veg')).toBe(false);
    expect(matchesDiet(['veg', 'egg'], 'egg')).toBe(true);
    expect(matchesDiet(['veg', 'egg', 'nonveg'], 'jain')).toBe(false);
    expect(matchesDiet(['jain'], 'jain')).toBe(true);
  });
  it('hides foods with no tags', () => {
    expect(matchesDiet(null, 'veg')).toBe(false);
    expect(matchesDiet([], 'veg')).toBe(false);
  });
});

describe('toPrefixQuery / searchWords', () => {
  it('builds a prefix AND query', () => {
    expect(toPrefixQuery('Dal ta')).toBe('dal:* & ta:*');
  });
  it('drops punctuation that could break tsquery syntax', () => {
    expect(toPrefixQuery("dal'; & | ! ( ) :*")).toBe('dal:*');
    expect(searchWords('a,b(c)')).toEqual(['a', 'b', 'c']);
  });
  it('keeps Hindi words', () => {
    expect(toPrefixQuery('दाल')).toBe('दाल:*');
  });
  it('returns null for empty or symbol-only input', () => {
    expect(toPrefixQuery('')).toBeNull();
    expect(toPrefixQuery(' !! ')).toBeNull();
  });
});

describe('parsePortions', () => {
  it('reads valid portions and skips bad ones', () => {
    expect(
      parsePortions([{ unit: 'katori', grams: 150 }, { unit: 'x' }, null, { unit: 'g', grams: 0 }]),
    ).toEqual([{ unit: 'katori', grams: 150 }]);
  });
  it('returns [] for non-arrays', () => {
    expect(parsePortions(null)).toEqual([]);
    expect(parsePortions({})).toEqual([]);
  });
});

describe('entryNutrition', () => {
  const dal = {
    per100: { kcal: 88, protein_g: 4, fat_g: 2.9, carbs_g: 12.3 },
    portions: [{ unit: 'katori', grams: 150 }],
  };
  it('1.5 katori of dal (150 g each) = 225 g = 198 kcal', () => {
    const n = entryNutrition(dal, 1.5, 'katori');
    expect(n?.grams).toBe(225);
    expect(n?.kcal).toBe(198);
    expect(n?.protein_g).toBe(9);
  });
  it('grams unit needs no portion', () => {
    expect(entryNutrition(dal, 100, 'g')?.kcal).toBe(88);
  });
  it('returns null for a unit with no portion', () => {
    expect(entryNutrition(dal, 1, 'roti')).toBeNull();
  });
});

describe('scaleLog', () => {
  const log = { qty: 1.5, grams: 225, kcal: 198, protein_g: 9, fat_g: 6.5, carbs_g: 27.7 };
  it('scales proportionally', () => {
    expect(scaleLog(log, 3)).toEqual({
      qty: 3,
      grams: 450,
      kcal: 396,
      protein_g: 18,
      fat_g: 13,
      carbs_g: 55.4,
    });
  });
  it('same qty keeps values', () => {
    expect(scaleLog(log, 1.5).kcal).toBe(198);
  });
  it('zero original qty gives zeros instead of NaN', () => {
    expect(scaleLog({ ...log, qty: 0 }, 2).kcal).toBe(0);
  });
});
