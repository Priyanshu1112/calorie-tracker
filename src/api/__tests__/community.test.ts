import { beforeEach, describe, expect, it, vi } from 'vitest';

interface Call {
  kind: 'from' | 'rpc';
  name: string;
  args?: unknown;
  ops: [string, unknown[]][];
}
const calls: Call[] = [];

vi.mock('../client', () => {
  const from = (name: string) => {
    const call: Call = { kind: 'from', name, ops: [] };
    calls.push(call);
    const b: Record<string, unknown> = {};
    for (const op of ['select', 'eq', 'order', 'limit']) {
      b[op] = (...args: unknown[]) => {
        call.ops.push([op, args]);
        return b;
      };
    }
    b.maybeSingle = () => {
      call.ops.push(['maybeSingle', []]);
      return Promise.resolve({ data: null, error: null });
    };
    b.then = (resolve: (v: unknown) => unknown) => resolve({ data: [], error: null });
    return b;
  };
  const auth = {
    getSession: () => Promise.resolve({ data: { session: { user: { id: 'me-1' } } } }),
  };
  const rpc = (name: string, args: unknown) => {
    calls.push({ kind: 'rpc', name, args, ops: [] });
    return Promise.resolve({ data: null, error: null });
  };
  return { supabase: { from, rpc, auth } };
});

import {
  communityErrorCode,
  getMyPublicProfile,
  listCommunityComments,
  listCommunityDishes,
  rateDish,
  reportComment,
  reportDish,
  shareRecipe,
  useDish,
} from '../community';

beforeEach(() => {
  calls.length = 0;
});

describe('community api', () => {
  it('getMyPublicProfile reads only the caller own row (all public profiles are readable)', async () => {
    await getMyPublicProfile();
    expect(calls[0]).toMatchObject({ kind: 'from', name: 'public_profiles' });
    expect(calls[0]!.ops).toContainEqual(['eq', ['user_id', 'me-1']]);
  });

  it('reads dishes only through the filtered views, never the tables', async () => {
    await listCommunityDishes();
    await listCommunityComments('d1');
    expect(calls.map((c) => c.name)).toEqual([
      'community_dishes_public',
      'community_comments_public',
    ]);
  });

  it('share_recipe sends only ids and the author choice, never nutrition', async () => {
    await shareRecipe('r1', false);
    expect(calls[0]).toMatchObject({
      kind: 'rpc',
      name: 'share_recipe',
      args: { p_recipe_id: 'r1', p_show_author: false },
    });
    expect(Object.keys(calls[0]!.args as object).sort()).toEqual(['p_recipe_id', 'p_show_author']);
  });

  it('maps the RPC argument names', async () => {
    await rateDish('d1', 4);
    await useDish('d1');
    await reportDish('d1', 'spam', 'note');
    await reportComment('c1', 'abuse');
    expect(calls.map((c) => [c.name, c.args])).toEqual([
      ['rate_dish', { p_id: 'd1', p_accuracy: 4 }],
      ['use_dish', { p_id: 'd1' }],
      ['report_item', { p_dish_id: 'd1', p_reason: 'spam', p_note: 'note' }],
      ['report_item', { p_comment_id: 'c1', p_reason: 'abuse', p_note: undefined }],
    ]);
  });
});

describe('communityErrorCode', () => {
  it('finds the code in a Postgres message', () => {
    expect(communityErrorCode('RATE_LIMIT')).toBe('RATE_LIMIT');
    expect(communityErrorCode('Error: CUSTOM_FOOD (details)')).toBe('CUSTOM_FOOD');
  });
  it('returns null for unknown or empty messages', () => {
    expect(communityErrorCode('boom')).toBeNull();
    expect(communityErrorCode(null)).toBeNull();
  });
});
