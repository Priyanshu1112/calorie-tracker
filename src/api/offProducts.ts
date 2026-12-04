import { supabase } from './client';
import type { Database } from '../types/db';
import { mapOffProduct } from '../lib/barcode';
import type { Gtin, OffMapped } from '../lib/barcode';
import { ENERGY_ERROR, ENERGY_WARN, energyGap } from '../lib/energy';

export type OffRow = Database['public']['Tables']['off_products']['Row'];

/** A product as the scan UI needs it (cache row or fresh Open Food Facts data). */
export type OffProduct = Omit<OffMapped, 'energy_warning'> & {
  energy_warning: 'ok' | 'warning';
};

export type LookupResult =
  | { status: 'found'; product: OffProduct }
  /** `prefill` is set when OFF had the product but the numbers did not add up (manual entry, pre-filled). */
  | { status: 'not_found'; prefill?: OffMapped }
  | { status: 'busy' };

export const OFF_BUSY_MESSAGE =
  'Open Food Facts is busy. Try again in a minute, or enter it by hand.';

/** Client-side limit per tab; OFF allows 15 reads/min per IP, we stay below it. */
export const MAX_FETCHES_PER_MINUTE = 10;
let fetchTimes: number[] = [];

/** Test helper: forgets earlier fetches. */
export function resetOffRateLimit(): void {
  fetchTimes = [];
}

function takeSlot(now: number): boolean {
  fetchTimes = fetchTimes.filter((t) => now - t < 60_000);
  if (fetchTimes.length >= MAX_FETCHES_PER_MINUTE) return false;
  fetchTimes.push(now);
  return true;
}

export function offUrl(gtin: Gtin): string {
  return (
    'https://world.openfoodfacts.org/api/v3.6/product/' +
    gtin +
    '.json?fields=code,product_name,brands,nutriments,serving_quantity&app_name=PhysiqueCoach'
  );
}

function fromRow(r: OffRow): OffProduct {
  const gap = energyGap(r.kcal_100g, r.protein_100g, r.fat_100g, r.carbs_100g);
  return {
    barcode: r.barcode,
    name: r.name,
    brand: r.brand,
    kcal_100g: r.kcal_100g,
    protein_100g: r.protein_100g,
    fat_100g: r.fat_100g,
    carbs_100g: r.carbs_100g,
    fiber_100g: r.fiber_100g,
    serving_g: r.serving_g,
    energy_warning: gap > ENERGY_WARN && gap <= ENERGY_ERROR ? 'warning' : 'ok',
  };
}

interface OffResponse {
  status?: string | number;
  product?: {
    code: string;
    product_name?: string;
    brands?: string;
    nutriments?: Record<string, number | string | undefined>;
    serving_quantity?: number | string;
  };
}

/** Cache first; on a miss one browser fetch to Open Food Facts, then the product is cached. */
export async function lookupBarcode(gtin: Gtin): Promise<LookupResult> {
  const cached = await supabase.from('off_products').select('*').eq('barcode', gtin).maybeSingle();
  if (!cached.error && cached.data) {
    return { status: 'found', product: fromRow(cached.data as OffRow) };
  }

  if (!takeSlot(Date.now())) return { status: 'busy' };
  let res: Response;
  try {
    res = await fetch(offUrl(gtin));
  } catch {
    return { status: 'busy' };
  }
  if (res.status === 429 || res.status === 503 || res.status >= 500) return { status: 'busy' };
  let body: OffResponse | null = null;
  try {
    body = (await res.json()) as OffResponse;
  } catch {
    body = null;
  }
  const ok = res.ok && body !== null && body.status === 'success' && body.product !== undefined;
  if (!ok || !body?.product) return { status: 'not_found' };

  const mapped = mapOffProduct({ ...body.product, code: body.product.code ?? gtin });
  if (mapped === null) return { status: 'not_found' };
  if (mapped.energy_warning === 'error') return { status: 'not_found', prefill: mapped };

  // Cache for everyone; a failure here does not matter to the user.
  try {
    await supabase.rpc('cache_off_product', {
      p: {
        barcode: mapped.barcode,
        name: mapped.name,
        brand: mapped.brand,
        kcal_100g: mapped.kcal_100g,
        protein_100g: mapped.protein_100g,
        fat_100g: mapped.fat_100g,
        carbs_100g: mapped.carbs_100g,
        fiber_100g: mapped.fiber_100g,
        serving_g: mapped.serving_g,
      },
    });
  } catch {
    // ignored on purpose
  }
  return { status: 'found', product: { ...mapped, energy_warning: mapped.energy_warning } };
}
