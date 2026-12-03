import { beforeEach, describe, expect, it, vi } from 'vitest';

interface Call {
  tier?: string;
  limit?: number;
  contains?: unknown;
  order?: string;
}
const calls: Call[] = [];
// rows the fake database holds per source tier
let db: Record<string, { name: string }[]> = {};
let failTier: string | null = null;

vi.mock('../client', () => {
  const builder = () => {
    const call: Call = {};
    calls.push(call);
    const b = {
      select: () => b,
      textSearch: () => b,
      contains: (_c: string, v: unknown) => {
        call.contains = v;
        return b;
      },
      eq: (_c: string, v: string) => {
        call.tier = v;
        return b;
      },
      order: (c: string) => {
        call.order = c;
        return b;
      },
      limit: (n: number) => {
        call.limit = n;
        const tier = call.tier ?? '';
        const result =
          failTier === tier
            ? { data: null, error: { message: 'boom' } }
            : { data: (db[tier] ?? []).slice(0, n), error: null };
        return Promise.resolve(result);
      },
    };
    return b;
  };
  return { supabase: { from: builder } };
});

import { searchFoods } from '../foods';

const rows = (prefix: string, n: number) =>
  Array.from({ length: n }, (_, i) => ({ name: `${prefix}${i}` }));

beforeEach(() => {
  calls.length = 0;
  failTier = null;
  db = {};
});

describe('searchFoods ranking happens before the limit', () => {
  it('returns curated first even when more than the limit of USDA rows match', () => {
    db = { curated: rows('Z-curated-', 3), usda: rows('A-usda-', 100), off: rows('A-off-', 100) };
    return searchFoods('dal:*', 'veg', 25).then(({ data }) => {
      expect(data).toHaveLength(25);
      expect(data?.slice(0, 3).map((r) => r.name)).toEqual([
        'Z-curated-0',
        'Z-curated-1',
        'Z-curated-2',
      ]);
      expect(data?.slice(3).every((r) => r.name.startsWith('A-usda-'))).toBe(true);
    });
  });

  it('limits each tier query to the remaining slots and stops when full', async () => {
    db = { curated: rows('c', 10), usda: rows('u', 100), off: rows('o', 100) };
    await searchFoods('dal:*', 'veg', 25);
    expect(calls.map((c) => [c.tier, c.limit])).toEqual([
      ['curated', 25],
      ['usda', 15],
    ]);
  });

  it('filters by diet tag and orders by name inside the query', async () => {
    db = { curated: rows('c', 1) };
    await searchFoods('dal:*', 'jain', 25);
    expect(calls[0]?.contains).toEqual(['jain']);
    expect(calls[0]?.order).toBe('name');
  });

  it('returns the error of a failing tier', async () => {
    db = { curated: rows('c', 1) };
    failTier = 'usda';
    const res = await searchFoods('dal:*', 'veg', 25);
    expect(res.data).toBeNull();
    expect(res.error?.message).toBe('boom');
  });
});
