// T-30: turn the USDA FoodData Central "SR Legacy" CSV files into a seed SQL file.
// Usage: npx tsx scripts/import-usda.ts <usda-dir> <out.sql>
// Data: USDA FoodData Central (public domain). Energy check: Atwater 4/4/9 (fitness-science skill).
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parse } from 'csv-parse/sync';

type Row = Record<string, string>;

export interface Portion {
  unit: 'tbsp' | 'cup' | 'piece';
  grams: number;
}

export interface UsdaFood {
  fdcId: number;
  name: string;
  kcal: number;
  protein: number;
  fat: number;
  carbs: number;
  fiber: number | null;
  portions: Portion[];
  dietTags: string[];
}

export interface Counts {
  read: number;
  skippedCategory: number;
  skippedNutrients: number;
  skippedEnergy: number;
  written: number;
}

export interface Tables {
  food: Row[];
  category: Row[];
  nutrient: Row[];
  portion: Row[];
  measureUnit: Row[];
}

const SKIP_CATEGORIES = new Set([
  'Fast Foods',
  'Restaurant Foods',
  'Baby Foods',
  'Meals, Entrees, and Side Dishes',
  'American Indian/Alaska Native Foods',
]);

const NONVEG_CATEGORIES = new Set([
  'Poultry Products',
  'Beef Products',
  'Pork Products',
  'Lamb, Veal, and Game Products',
  'Finfish and Shellfish Products',
  'Sausages and Luncheon Meats',
]);

const ROOT_VEG_PREFIXES = ['Potato', 'Onion', 'Garlic', 'Carrot', 'Radish', 'Beet', 'Ginger', 'Turnip', 'Sweet potato', 'Yam'];

const NONVEG_WORDS = [
  'lard', 'tallow', 'chicken', 'beef', 'pork', 'fish', 'gelatin', 'anchovy', 'anchovies', 'bacon', 'shrimp',
  'ham', 'turkey', 'mutton', 'lamb', 'crab', 'lobster', 'oyster', 'salmon', 'tuna', 'sardine',
];

const hasWord = (text: string, words: readonly string[]): boolean =>
  new RegExp(`\\b(${words.join('|')})\\b`, 'i').test(text);

const round1 = (n: number): number => Math.round(n * 10) / 10;

export function readCsv(path: string): Row[] {
  return parse(readFileSync(path, 'utf8'), { columns: true, skip_empty_lines: true, bom: true }) as Row[];
}

/** Diet tags per T-30 rules; the nonveg word list is checked first and overrides everything. */
export function dietTags(description: string, category: string): string[] {
  const hasBrothOrStock = hasWord(description, ['broth', 'stock']) && !/vegetable/i.test(description);
  if (hasWord(description, NONVEG_WORDS) || hasBrothOrStock) return ['nonveg'];
  if (NONVEG_CATEGORIES.has(category)) return ['nonveg'];
  if (hasWord(description, ['egg', 'eggs'])) return ['egg', 'nonveg'];
  if (category === 'Vegetables and Vegetable Products' && ROOT_VEG_PREFIXES.some((p) => description.startsWith(p))) {
    return ['veg', 'egg', 'nonveg'];
  }
  return ['veg', 'egg', 'nonveg', 'jain'];
}

/** Atwater 4/4/9 energy check: relative error above 35% is an error (fitness-science). */
export function energyError(kcal: number, protein: number, fat: number, carbs: number): boolean {
  if (kcal > 900) return true; // outside the foods.kcal_100g DB check (max 900 = pure fat by Atwater)
  const calc = 4 * protein + 4 * carbs + 9 * fat;
  if (kcal === 0) return calc > 0;
  return Math.abs(kcal - calc) > 0.35 * kcal;
}

function portionUnit(text: string): Portion['unit'] | null {
  if (text.includes('tbsp') || text.includes('tablespoon')) return 'tbsp';
  if (text.includes('cup')) return 'cup';
  if (['slice', 'piece', 'medium', 'large', 'small', 'whole', 'egg'].some((w) => text.includes(w))) return 'piece';
  return null;
}

/** First match wins per unit; grams are for 1 unit (gram_weight / amount). */
export function mapPortions(rows: Row[], unitNames: Map<string, string>): Portion[] {
  const out: Portion[] = [];
  for (const r of rows) {
    const text = [unitNames.get(r['measure_unit_id'] ?? ''), r['modifier'], r['portion_description']]
      .filter((s): s is string => Boolean(s))
      .join(' ')
      .toLowerCase();
    const unit = portionUnit(text);
    if (!unit || out.some((p) => p.unit === unit)) continue;
    const weight = Number(r['gram_weight']);
    const amount = Number(r['amount']);
    if (!Number.isFinite(weight) || weight <= 0) continue;
    const grams = round1(amount > 0 ? weight / amount : weight);
    if (grams > 0) out.push({ unit, grams });
  }
  return out;
}

export function convert(t: Tables): { foods: UsdaFood[]; counts: Counts } {
  const counts: Counts = { read: 0, skippedCategory: 0, skippedNutrients: 0, skippedEnergy: 0, written: 0 };
  const categories = new Map(t.category.map((c) => [c['id'] ?? '', c['description'] ?? '']));
  const unitNames = new Map(t.measureUnit.map((u) => [u['id'] ?? '', u['name'] ?? '']));
  const nutrients = new Map<string, Map<string, number>>();
  for (const n of t.nutrient) {
    const id = n['fdc_id'] ?? '';
    const amount = Number(n['amount']);
    if (!Number.isFinite(amount)) continue;
    let m = nutrients.get(id);
    if (!m) {
      m = new Map<string, number>();
      nutrients.set(id, m);
    }
    m.set(n['nutrient_id'] ?? '', amount);
  }
  const portions = new Map<string, Row[]>();
  for (const p of t.portion) {
    const id = p['fdc_id'] ?? '';
    const list = portions.get(id);
    if (list) list.push(p);
    else portions.set(id, [p]);
  }

  const foods: UsdaFood[] = [];
  for (const f of t.food) {
    counts.read++;
    const category = categories.get(f['food_category_id'] ?? '') ?? '';
    if (SKIP_CATEGORIES.has(category)) {
      counts.skippedCategory++;
      continue;
    }
    const n = nutrients.get(f['fdc_id'] ?? '');
    const kcal = n?.get('1008');
    const protein = n?.get('1003');
    const fat = n?.get('1004');
    const carbs = n?.get('1005');
    if (kcal === undefined || protein === undefined || fat === undefined || carbs === undefined) {
      counts.skippedNutrients++;
      continue;
    }
    const fiber = n?.get('1079');
    const row: UsdaFood = {
      fdcId: Number(f['fdc_id']),
      name: f['description'] ?? '',
      kcal: round1(kcal),
      protein: round1(protein),
      fat: round1(fat),
      carbs: round1(carbs),
      fiber: fiber === undefined ? null : round1(fiber),
      portions: mapPortions(
        [...(portions.get(f['fdc_id'] ?? '') ?? [])].sort((a, b) => Number(a['seq_num']) - Number(b['seq_num'])),
        unitNames,
      ),
      dietTags: dietTags(f['description'] ?? '', category),
    };
    if (energyError(row.kcal, row.protein, row.fat, row.carbs)) {
      counts.skippedEnergy++;
      continue;
    }
    foods.push(row);
  }
  counts.written = foods.length;
  return { foods, counts };
}

const q = (s: string): string => `'${s.replace(/'/g, "''")}'`;

export function toSql(foods: UsdaFood[], batch = 500): string {
  const cols =
    'insert into public.foods (name, kcal_100g, protein_100g, fat_100g, carbs_100g, fiber_100g, portions, diet_tags, source, source_type, usda_fdc_id, verified) values\n';
  const chunks: string[] = [];
  for (let i = 0; i < foods.length; i += batch) {
    const rows = foods.slice(i, i + batch).map(
      (f) =>
        `(${q(f.name)}, ${f.kcal}, ${f.protein}, ${f.fat}, ${f.carbs}, ${f.fiber ?? 'null'}, ${q(JSON.stringify(f.portions))}::jsonb, ` +
        `array[${f.dietTags.map(q).join(', ')}]::text[], 'USDA FoodData Central SR Legacy ' || ${f.fdcId}, 'usda', ${f.fdcId}, true)`,
    );
    chunks.push(`${cols}${rows.join(',\n')}\non conflict (usda_fdc_id) do nothing;\n`);
  }
  return `-- Generated by scripts/import-usda.ts from USDA FoodData Central SR Legacy (public domain).\n${chunks.join('\n')}`;
}

export function run(dir: string, out: string): Counts {
  const { foods, counts } = convert({
    food: readCsv(join(dir, 'food.csv')),
    category: readCsv(join(dir, 'food_category.csv')),
    nutrient: readCsv(join(dir, 'food_nutrient.csv')),
    portion: readCsv(join(dir, 'food_portion.csv')),
    measureUnit: readCsv(join(dir, 'measure_unit.csv')),
  });
  writeFileSync(out, toSql(foods));
  return counts;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [dir, out] = process.argv.slice(2);
  if (!dir || !out) {
    process.stderr.write('Usage: npx tsx scripts/import-usda.ts <usda-dir> <out.sql>\n');
    process.exit(1);
  }
  const c = run(dir, out);
  process.stdout.write(
    `read: ${c.read}\nskipped by category: ${c.skippedCategory}\nskipped missing nutrients: ${c.skippedNutrients}\nskipped energy check: ${c.skippedEnergy}\nwritten: ${c.written}\n`,
  );
}
