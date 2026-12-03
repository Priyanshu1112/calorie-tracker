// T-16: validator for data/foods.csv.
// Energy check: Atwater 4/4/9 (fitness-science skill): calc = 4*protein + 4*carbs + 9*fat per 100 g;
// |kcal - calc| > 20% of kcal is a warning, > 35% is an error.
// Usage: npx tsx scripts/validate-foods.ts <csv> [--draft]
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { parse } from 'csv-parse/sync';
import { UNITS } from '../src/lib/units';

export const COLUMNS = [
  'name',
  'name_hi',
  'kcal_100g',
  'protein_100g',
  'fat_100g',
  'carbs_100g',
  'fiber_100g',
  'portions',
  'diet_tags',
  'source',
  'verified',
] as const;

const NUMBER_COLUMNS = ['kcal_100g', 'protein_100g', 'fat_100g', 'carbs_100g', 'fiber_100g'] as const;
export const DIET_TAGS = ['veg', 'egg', 'nonveg', 'jain'] as const;

export type FoodRow = Record<(typeof COLUMNS)[number], string>;

export interface Issue {
  line: number;
  name: string;
  message: string;
}

export interface Result {
  rows: FoodRow[];
  errors: Issue[];
  warnings: Issue[];
}

const NUM = /^-?\d+(\.\d+)?$/;

export function parseFoods(csv: string): FoodRow[] {
  const raw = parse(csv, { columns: true, skip_empty_lines: true, bom: true, relax_column_count: false }) as Record<
    string,
    string
  >[];
  return raw.map((r) => {
    const row = {} as FoodRow;
    for (const c of COLUMNS) row[c] = (r[c] ?? '').trim();
    return row;
  });
}

export function validateFoods(csv: string, opts: { draft?: boolean } = {}): Result {
  const draft = opts.draft === true;
  const errors: Issue[] = [];
  const warnings: Issue[] = [];
  const header = csv.replace(/^﻿/, '').split(/\r?\n/, 1)[0] ?? '';
  if (header !== COLUMNS.join(',')) {
    errors.push({ line: 1, name: '', message: `header must be exactly: ${COLUMNS.join(',')}` });
    return { rows: [], errors, warnings };
  }
  const rows = parseFoods(csv);
  const seen = new Set<string>();
  rows.forEach((row, i) => {
    const line = i + 2;
    const err = (message: string): void => void errors.push({ line, name: row.name, message });
    if (row.name === '') err('name is empty');
    const key = row.name.toLowerCase();
    if (seen.has(key)) err('duplicate name');
    seen.add(key);

    const nums: Record<string, number> = {};
    for (const c of NUMBER_COLUMNS) {
      const v = row[c];
      if (v === '') {
        if (!draft) err(`empty number: ${c}`);
        continue;
      }
      if (!NUM.test(v)) {
        err(`not a number: ${c}`);
        continue;
      }
      nums[c] = Number(v);
      if (nums[c] < 0) err(`negative value: ${c}`);
    }
    const kcal = nums['kcal_100g'];
    if (kcal !== undefined && (kcal < 0 || kcal > 900)) err('kcal outside 0-900');

    if (row.portions !== '') {
      for (const pair of row.portions.split('|')) {
        const [unit = '', grams = '', ...rest] = pair.split(':');
        if (!(UNITS as readonly string[]).includes(unit)) err(`unknown unit in portions: ${unit}`);
        else if (rest.length > 0 || !NUM.test(grams) || Number(grams) <= 0) err(`bad portion grams: ${pair}`);
      }
    }
    if (row.diet_tags !== '') {
      for (const tag of row.diet_tags.split('|')) {
        if (!(DIET_TAGS as readonly string[]).includes(tag)) err(`unknown diet tag: ${tag}`);
      }
    }
    if (row.source === '') err('source is empty');
    if (row.verified !== 'true' && row.verified !== 'false') err('verified must be true or false');

    const p = nums['protein_100g'];
    const f = nums['fat_100g'];
    const c = nums['carbs_100g'];
    if (!draft && kcal !== undefined && p !== undefined && f !== undefined && c !== undefined) {
      const calc = 4 * p + 4 * c + 9 * f;
      const diff = Math.abs(kcal - calc);
      if (diff > 0.35 * kcal) err(`energy check failed: kcal ${kcal} vs 4P+4C+9F ${calc.toFixed(0)} (over 35%)`);
      else if (diff > 0.2 * kcal) {
        warnings.push({ line, name: row.name, message: `energy check: kcal ${kcal} vs 4P+4C+9F ${calc.toFixed(0)} (over 20%)` });
      }
    }
  });
  return { rows, errors, warnings };
}

const fmt = (i: Issue): string => `line ${i.line} (${i.name}): ${i.message}`;

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2);
  const draft = args.includes('--draft');
  const path = args.find((a) => !a.startsWith('--'));
  if (!path) {
    process.stderr.write('Usage: npx tsx scripts/validate-foods.ts <csv> [--draft]\n');
    process.exit(1);
  }
  const r = validateFoods(readFileSync(path, 'utf8'), { draft });
  for (const w of r.warnings) process.stdout.write(`WARNING ${fmt(w)}\n`);
  for (const e of r.errors) process.stderr.write(`ERROR ${fmt(e)}\n`);
  process.stdout.write(`${r.rows.length} rows, ${r.errors.length} errors, ${r.warnings.length} warnings\n`);
  process.exit(r.errors.length > 0 ? 1 : 0);
}
