// Barcode (GTIN) and Open Food Facts helpers. Pure: no browser or network APIs.
import { ENERGY_ERROR, ENERGY_WARN, energyGap } from './energy.ts';

/** 13 digits (EAN-13 form), or 8 digits for EAN-8. */
export type Gtin = string;

/**
 * Checks the GS1 check digit (GS1 General Specifications, mod-10): from the right, skipping the
 * check digit itself, weights alternate 3, 1, 3, ...; the check digit makes the sum a multiple of 10.
 */
function checkDigitOk(digits: string): boolean {
  const body = digits.slice(0, -1);
  let sum = 0;
  for (let i = 0; i < body.length; i++) {
    const d = Number(body[body.length - 1 - i]);
    sum += i % 2 === 0 ? 3 * d : d;
  }
  return (10 - (sum % 10)) % 10 === Number(digits[digits.length - 1]);
}

/** EAN-8, UPC-A (12) or EAN-13 with a valid check digit. UPC-A gets a leading 0. Otherwise null. */
export function normalizeBarcode(raw: string): Gtin | null {
  const s = raw.replace(/\s+/g, '');
  if (!/^[0-9]+$/.test(s)) return null;
  if (s.length !== 8 && s.length !== 12 && s.length !== 13) return null;
  if (!checkDigitOk(s)) return null;
  return s.length === 12 ? `0${s}` : s;
}

export interface OffNutriments {
  [k: string]: number | string | undefined;
}

export interface OffProductIn {
  code: string;
  product_name?: string;
  brands?: string;
  nutriments?: OffNutriments;
  serving_quantity?: number | string;
}

export interface OffMapped {
  barcode: Gtin;
  name: string;
  brand: string | null;
  kcal_100g: number;
  protein_100g: number;
  fat_100g: number;
  carbs_100g: number;
  fiber_100g: number | null;
  serving_g: number | null;
  energy_warning: 'ok' | 'warning' | 'error';
}

const KCAL_PER_KJ = 1 / 4.184; // thermochemical calorie

function num(v: number | string | undefined): number | null {
  if (v === undefined || v === '') return null;
  const n = typeof v === 'number' ? v : Number(v);
  return Number.isFinite(n) ? n : null;
}

/**
 * Maps an Open Food Facts product to our per-100 g shape. Returns null when the name or any of
 * kcal/protein/fat/carbs is missing or out of the `foods` check ranges (the caller then offers
 * manual entry). `energy_warning` uses the Atwater rule (fitness-science "Food data energy check").
 */
export function mapOffProduct(p: OffProductIn): OffMapped | null {
  const barcode = normalizeBarcode(p.code ?? '');
  const name = (p.product_name ?? '').trim();
  if (barcode === null || name.length === 0 || name.length > 200) return null;
  const n = p.nutriments ?? {};
  let kcal = num(n['energy-kcal_100g']);
  if (kcal === null) {
    const kj = num(n['energy-kj_100g']);
    if (kj !== null) kcal = kj * KCAL_PER_KJ;
  }
  const protein = num(n['proteins_100g']);
  const fat = num(n['fat_100g']);
  const carbs = num(n['carbohydrates_100g']);
  if (kcal === null || protein === null || fat === null || carbs === null) return null;
  if (kcal < 0 || kcal > 900) return null;
  for (const v of [protein, fat, carbs]) if (v < 0 || v > 100) return null;
  const fiber = num(n['fiber_100g']);
  const serving = num(p.serving_quantity);
  const gap = energyGap(kcal, protein, fat, carbs);
  const brand = (p.brands ?? '').split(',')[0]?.trim() ?? '';
  return {
    barcode,
    name,
    brand: brand.length > 0 && brand.length <= 200 ? brand : null,
    kcal_100g: kcal,
    protein_100g: protein,
    fat_100g: fat,
    carbs_100g: carbs,
    fiber_100g: fiber !== null && fiber >= 0 && fiber <= 100 ? fiber : null,
    serving_g: serving !== null && serving >= 1 && serving <= 2000 ? serving : null,
    energy_warning: gap > ENERGY_ERROR ? 'error' : gap > ENERGY_WARN ? 'warning' : 'ok',
  };
}
