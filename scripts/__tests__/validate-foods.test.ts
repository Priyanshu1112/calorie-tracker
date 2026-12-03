import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { validateFoods } from '../validate-foods';
import { toSeedSql } from '../import-foods';

const HEADER = 'name,name_hi,kcal_100g,protein_100g,fat_100g,carbs_100g,fiber_100g,portions,diet_tags,source,verified';
const bad = readFileSync(join(__dirname, '..', '..', 'data', 'fixtures', 'bad-rows.csv'), 'utf8');

const errorsFor = (name: string, draft = false): string[] =>
  validateFoods(bad, { draft })
    .errors.filter((e) => e.name.toLowerCase() === name)
    .map((e) => e.message);

describe('validateFoods: one fixture row per error type', () => {
  it('empty number', () => expect(errorsFor('empty-number')).toContain('empty number: kcal_100g'));
  it('empty number is skipped in draft mode', () => expect(errorsFor('empty-number', true)).toEqual([]));
  it('kcal outside 0-900', () => expect(errorsFor('kcal-too-high')).toContain('kcal outside 0-900'));
  it('negative macro', () => expect(errorsFor('negative-macro')).toContain('negative value: protein_100g'));
  it('unknown unit', () => expect(errorsFor('unknown-unit')).toContain('unknown unit in portions: bucket'));
  it('unknown diet tag', () => expect(errorsFor('unknown-tag')).toContain('unknown diet tag: vegan'));
  it('empty source', () => expect(errorsFor('empty-source')).toContain('source is empty'));
  it('duplicate name, case-insensitive', () => {
    const dup = validateFoods(bad).errors.filter((e) => e.message === 'duplicate name');
    expect(dup).toHaveLength(1);
    expect(dup[0]?.name).toBe('duplicate');
  });
  it('verified must be true or false', () => expect(errorsFor('bad-verified')).toContain('verified must be true or false'));
  it('energy error above 35%', () => {
    expect(errorsFor('energy-error').some((m) => m.startsWith('energy check failed'))).toBe(true);
  });
  it('energy 20-35% is a warning, not an error', () => {
    const r = validateFoods(bad);
    expect(r.errors.filter((e) => e.name === 'energy-warning')).toEqual([]);
    expect(r.warnings.filter((w) => w.name === 'energy-warning')).toHaveLength(1);
  });
  it('draft mode still checks format', () => {
    expect(errorsFor('unknown-unit', true)).toContain('unknown unit in portions: bucket');
  });
});

describe('validateFoods: good rows and header', () => {
  const good = `${HEADER}\nDal tadka,दाल तड़का,88,4,2.9,12.3,2.1,serving:150|katori:150,veg|egg|nonveg,Estimated: standard recipe from USDA ingredients,false\n`;
  it('passes a good row with no errors or warnings', () => {
    const r = validateFoods(good);
    expect(r.errors).toEqual([]);
    expect(r.warnings).toEqual([]);
    expect(r.rows).toHaveLength(1);
  });
  it('rejects a wrong header', () => {
    expect(validateFoods('name,kcal\nx,1\n').errors).toHaveLength(1);
  });
});

describe('toSeedSql', () => {
  it('doubles single quotes and writes jsonb portions and tag arrays', () => {
    const csv = `${HEADER}\nBaker's roti,,266,9.9,3.1,54,2.1,roti:40,veg|jain,Test,false\n`;
    const sql = toSeedSql(validateFoods(csv).rows);
    expect(sql).toContain("'Baker''s roti'");
    expect(sql).toContain(`'[{"unit":"roti","grams":40}]'::jsonb`);
    expect(sql).toContain("array['veg', 'jain']::text[]");
  });
});
