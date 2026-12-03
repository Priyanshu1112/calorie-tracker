// T-16: build data/foods.csv from the standard recipes in data/recipes/*.json.
// Per-100 g values = recipeNutrition() (T-31) over USDA SR Legacy ingredient values (public domain).
// Usage: npx tsx scripts/build-dishes.ts [usda-dir] [recipes-dir] [out.csv]
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { dietTags, readCsv } from './import-usda';
import { recipeNutrition, type Macros } from '../src/lib/recipe';
import { COLUMNS, validateFoods } from './validate-foods';

export const SOURCE = 'Estimated: standard recipe from USDA ingredients';
const DIET_ORDER = ['veg', 'egg', 'nonveg', 'jain'] as const;

export interface RecipeIngredient {
  fdc_id: number;
  name: string;
  grams: number;
}

export interface Recipe {
  name: string;
  name_hi: string;
  servings: number;
  cooked_weight_g: number;
  /** Extra portions besides 'serving': unit -> grams (for ml: grams per ml). */
  portions: Record<string, number>;
  ingredients: RecipeIngredient[];
  note?: string;
}

export interface UsdaIngredient {
  description: string;
  per100: Macros;
  tags: string[];
}

const round1 = (n: number): number => Math.round(n * 10) / 10;

export function buildRow(recipe: Recipe, usda: ReadonlyMap<number, UsdaIngredient>): string[] {
  let tags: string[] = [...DIET_ORDER];
  const items = recipe.ingredients.map((ing) => {
    const u = usda.get(ing.fdc_id);
    if (!u) throw new Error(`${recipe.name}: unknown fdc_id ${ing.fdc_id}`);
    if (u.description !== ing.name) throw new Error(`${recipe.name}: fdc_id ${ing.fdc_id} is "${u.description}", not "${ing.name}"`);
    tags = tags.filter((t) => u.tags.includes(t));
    return { grams: ing.grams, per100: u.per100 };
  });
  const n = recipeNutrition({ items, servings: recipe.servings, cookedWeightG: recipe.cooked_weight_g });
  const portions = [`serving:${round1(n.servingGrams)}`, ...Object.entries(recipe.portions).map(([u, g]) => `${u}:${g}`)];
  return [
    recipe.name,
    recipe.name_hi,
    String(n.per100g.kcal),
    String(n.per100g.protein),
    String(n.per100g.fat),
    String(n.per100g.carbs),
    String(n.per100g.fiber),
    portions.join('|'),
    tags.join('|'),
    SOURCE,
    'false',
  ];
}

const esc = (s: string): string => (/[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);

export function buildCsv(recipes: readonly Recipe[], usda: ReadonlyMap<number, UsdaIngredient>): string {
  const lines = [COLUMNS.join(','), ...recipes.map((r) => buildRow(r, usda).map(esc).join(','))];
  return `${lines.join('\n')}\n`;
}

/** Loads only the ingredients the recipes reference. Nutrient ids: 1008 kcal, 1003 protein, 1004 fat, 1005 carbs, 1079 fiber. */
export function loadUsda(dir: string, ids: ReadonlySet<number>): Map<number, UsdaIngredient> {
  const categories = new Map(readCsv(join(dir, 'food_category.csv')).map((c) => [c['id'] ?? '', c['description'] ?? '']));
  const foods = new Map<number, { description: string; category: string }>();
  for (const f of readCsv(join(dir, 'food.csv'))) {
    const id = Number(f['fdc_id']);
    if (ids.has(id)) foods.set(id, { description: f['description'] ?? '', category: categories.get(f['food_category_id'] ?? '') ?? '' });
  }
  const vals = new Map<number, Map<string, number>>();
  for (const r of readCsv(join(dir, 'food_nutrient.csv'))) {
    const id = Number(r['fdc_id']);
    if (!ids.has(id)) continue;
    const m = vals.get(id) ?? new Map<string, number>();
    m.set(r['nutrient_id'] ?? '', Number(r['amount']));
    vals.set(id, m);
  }
  const out = new Map<number, UsdaIngredient>();
  for (const [id, f] of foods) {
    const m = vals.get(id);
    const get = (k: string): number => m?.get(k) ?? Number.NaN;
    const per100: Macros = { kcal: get('1008'), protein: get('1003'), fat: get('1004'), carbs: get('1005'), fiber: m?.get('1079') ?? 0 };
    if ([per100.kcal, per100.protein, per100.fat, per100.carbs].some(Number.isNaN)) throw new Error(`USDA ${id} (${f.description}) lacks a required nutrient`);
    out.set(id, { description: f.description, per100, tags: dietTags(f.description, f.category) });
  }
  return out;
}

export function loadRecipes(dir: string): Recipe[] {
  return readdirSync(dir)
    .filter((f) => f.endsWith('.json'))
    .sort()
    .flatMap((f) => JSON.parse(readFileSync(join(dir, f), 'utf8')) as Recipe[]);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [usdaDir = 'data/usda/FoodData_Central_sr_legacy_food_csv_2018-04', recipesDir = 'data/recipes', out = 'data/foods.csv'] =
    process.argv.slice(2);
  const recipes = loadRecipes(recipesDir);
  const ids = new Set(recipes.flatMap((r) => r.ingredients.map((i) => i.fdc_id)));
  const csv = buildCsv(recipes, loadUsda(usdaDir, ids));
  const res = validateFoods(csv);
  for (const w of res.warnings) process.stdout.write(`WARNING line ${w.line} (${w.name}): ${w.message}\n`);
  if (res.errors.length > 0) {
    for (const e of res.errors) process.stderr.write(`ERROR line ${e.line} (${e.name}): ${e.message}\n`);
    process.exit(1);
  }
  writeFileSync(out, csv);
  process.stdout.write(`${recipes.length} dishes written to ${out} (${res.warnings.length} warnings)\n`);
}
