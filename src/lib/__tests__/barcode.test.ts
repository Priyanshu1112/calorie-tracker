import { describe, expect, it } from 'vitest';
import { mapOffProduct, normalizeBarcode } from '../barcode';

describe('normalizeBarcode', () => {
  it('accepts a valid EAN-13', () => {
    expect(normalizeBarcode('4006381333931')).toBe('4006381333931');
  });
  it('rejects a bad check digit', () => {
    expect(normalizeBarcode('4006381333932')).toBeNull();
  });
  it('turns UPC-A into 13 digits', () => {
    expect(normalizeBarcode('036000291452')).toBe('0036000291452');
  });
  it('keeps EAN-8 at 8 digits', () => {
    expect(normalizeBarcode('96385074')).toBe('96385074');
  });
  it('rejects wrong lengths and letters', () => {
    expect(normalizeBarcode('12345')).toBeNull();
    expect(normalizeBarcode('40063813339A1')).toBeNull();
    expect(normalizeBarcode('')).toBeNull();
  });
  it('trims spaces', () => {
    expect(normalizeBarcode(' 4006381333931 ')).toBe('4006381333931');
  });
});

const CODE = '4006381333931';
const base = (n: Record<string, number | string>, extra: Record<string, unknown> = {}) => ({
  code: CODE,
  product_name: 'Choco',
  nutriments: n,
  ...extra,
});

describe('mapOffProduct', () => {
  const ok = {
    'energy-kcal_100g': 500,
    proteins_100g: 7,
    fat_100g: 25,
    carbohydrates_100g: 62,
  };
  it('maps per-100 g values', () => {
    const m = mapOffProduct(base(ok));
    expect(m?.kcal_100g).toBe(500);
    expect(m?.energy_warning).toBe('ok'); // calc 501
    expect(m?.barcode).toBe(CODE);
  });
  it('converts kJ when kcal is missing', () => {
    const m = mapOffProduct(
      base({ 'energy-kj_100g': 2092, proteins_100g: 7, fat_100g: 25, carbohydrates_100g: 62 }),
    );
    expect(m?.kcal_100g).toBeCloseTo(500, 5);
  });
  it('returns null when a macro is missing', () => {
    expect(
      mapOffProduct(base({ 'energy-kcal_100g': 500, fat_100g: 25, carbohydrates_100g: 62 })),
    ).toBeNull();
  });
  it('returns null for kcal out of range', () => {
    expect(mapOffProduct(base({ ...ok, 'energy-kcal_100g': 950 }))).toBeNull();
  });
  it('returns null without a name', () => {
    expect(mapOffProduct({ code: CODE, nutriments: ok })).toBeNull();
  });
  it('flags a big energy gap as error', () => {
    const m = mapOffProduct(
      base({ 'energy-kcal_100g': 400, proteins_100g: 0, fat_100g: 0, carbohydrates_100g: 50 }),
    );
    expect(m?.energy_warning).toBe('error');
  });
  it('keeps a gap of 0.175 as ok and 0.25 as warning', () => {
    const a = mapOffProduct(
      base({ 'energy-kcal_100g': 400, proteins_100g: 10, fat_100g: 10, carbohydrates_100g: 50 }),
    );
    expect(a?.energy_warning).toBe('ok');
    const b = mapOffProduct(
      base({ 'energy-kcal_100g': 400, proteins_100g: 10, fat_100g: 5, carbohydrates_100g: 50 }),
    );
    expect(b?.energy_warning).toBe('warning'); // calc 285, gap 0.2875
  });
  it('reads serving_quantity', () => {
    expect(mapOffProduct(base(ok, { serving_quantity: '30' }))?.serving_g).toBe(30);
    expect(mapOffProduct(base(ok, { serving_quantity: 'abc' }))?.serving_g).toBeNull();
    expect(mapOffProduct(base(ok, { serving_quantity: 5000 }))?.serving_g).toBeNull();
  });
  it('takes the first brand', () => {
    expect(mapOffProduct(base(ok, { brands: 'Acme, Other' }))?.brand).toBe('Acme');
  });
});
