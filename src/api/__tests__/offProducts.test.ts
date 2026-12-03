import { beforeEach, describe, expect, it, vi } from 'vitest';

const db = vi.hoisted(() => ({
  cached: null as Record<string, unknown> | null,
  rpc: vi.fn(),
}));

vi.mock('../client', () => ({
  supabase: {
    from: () => ({
      select: () => ({
        eq: () => ({
          maybeSingle: () => Promise.resolve({ data: db.cached, error: null }),
        }),
      }),
    }),
    rpc: db.rpc,
  },
}));

import { MAX_FETCHES_PER_MINUTE, lookupBarcode, offUrl, resetOffRateLimit } from '../offProducts';

const GTIN = '4006381333931';
const okBody = {
  status: 'success',
  product: {
    code: GTIN,
    product_name: 'Choco',
    brands: 'Acme',
    nutriments: {
      'energy-kcal_100g': 500,
      proteins_100g: 7,
      fat_100g: 25,
      carbohydrates_100g: 62,
    },
    serving_quantity: '30',
  },
};

const respond = (status: number, body: unknown) =>
  Promise.resolve(new Response(JSON.stringify(body), { status }));

const fetchMock = vi.fn();

beforeEach(() => {
  db.cached = null;
  db.rpc.mockReset().mockResolvedValue({ error: null });
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
  resetOffRateLimit();
});

describe('lookupBarcode', () => {
  it('uses the cache without fetching', async () => {
    db.cached = {
      barcode: GTIN,
      name: 'Cached',
      brand: null,
      kcal_100g: 500,
      protein_100g: 7,
      fat_100g: 25,
      carbs_100g: 62,
      fiber_100g: null,
      serving_g: null,
    };
    const r = await lookupBarcode(GTIN);
    expect(r.status).toBe('found');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('on a miss fetches the exact URL and caches the product', async () => {
    fetchMock.mockReturnValue(respond(200, okBody));
    const r = await lookupBarcode(GTIN);
    expect(fetchMock).toHaveBeenCalledWith(
      'https://world.openfoodfacts.org/api/v3.6/product/4006381333931.json?fields=code,product_name,brands,nutriments,serving_quantity&app_name=PhysiqueCoach',
    );
    expect(offUrl(GTIN)).toBe(fetchMock.mock.calls[0]?.[0]);
    expect(r.status).toBe('found');
    expect(db.rpc).toHaveBeenCalledTimes(1);
    const [fn, args] = db.rpc.mock.calls[0] as [
      string,
      { p: { barcode: string; serving_g: number } },
    ];
    expect(fn).toBe('cache_off_product');
    expect(args.p.barcode).toBe(GTIN);
    expect(args.p.serving_g).toBe(30);
  });

  it('404 is not found', async () => {
    fetchMock.mockReturnValue(respond(404, { status: 'failure' }));
    expect((await lookupBarcode(GTIN)).status).toBe('not_found');
    expect(db.rpc).not.toHaveBeenCalled();
  });

  it('503 and network errors are busy', async () => {
    fetchMock.mockReturnValueOnce(respond(503, {}));
    expect((await lookupBarcode(GTIN)).status).toBe('busy');
    fetchMock.mockRejectedValueOnce(new TypeError('network'));
    expect((await lookupBarcode(GTIN)).status).toBe('busy');
  });

  it('a product whose numbers do not add up is not cached but offered pre-filled', async () => {
    fetchMock.mockReturnValue(
      respond(200, {
        status: 'success',
        product: {
          ...okBody.product,
          nutriments: {
            'energy-kcal_100g': 400,
            proteins_100g: 0,
            fat_100g: 0,
            carbohydrates_100g: 50,
          },
        },
      }),
    );
    const r = await lookupBarcode(GTIN);
    expect(r.status).toBe('not_found');
    expect(r.status === 'not_found' && r.prefill?.name).toBe('Choco');
    expect(db.rpc).not.toHaveBeenCalled();
  });

  it('the 11th fetch within a minute is busy without a request', async () => {
    fetchMock.mockImplementation(() => respond(404, { status: 'failure' }));
    for (let i = 0; i < MAX_FETCHES_PER_MINUTE; i++) await lookupBarcode(GTIN);
    expect(fetchMock).toHaveBeenCalledTimes(MAX_FETCHES_PER_MINUTE);
    expect((await lookupBarcode(GTIN)).status).toBe('busy');
    expect(fetchMock).toHaveBeenCalledTimes(MAX_FETCHES_PER_MINUTE);
  });
});
