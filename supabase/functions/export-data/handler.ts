// POST (signed in) -> { exported_at, tables: { <table>: rows[] } } with every row the user owns (RLS applies).
import { json, preflight } from '../_shared/http.ts';
import type { SupabaseClient } from '../_shared/supabase.ts';

export interface Deps {
  userClient(req: Request): SupabaseClient;
  now(): Date;
}

// [table, column used for a stable page order, optional owner column]. Tables other users can also
// read (public_profiles, comments) carry an owner column; the handler then adds .eq(ownerCol, userId)
// so the export only ever contains the caller's own rows.
export const EXPORT_TABLES: ReadonlyArray<readonly [string, string, string?]> = [
  ['profiles', 'user_id'],
  ['targets', 'id'],
  ['adjustments', 'id'],
  ['food_logs', 'id'],
  ['user_foods', 'id'],
  ['meal_templates', 'id'],
  ['meal_template_items', 'id'],
  ['day_status', 'id'],
  ['weights', 'id'],
  ['measurements', 'id'],
  ['recipes', 'id'],
  ['recipe_items', 'id'],
  ['anime_profiles', 'id'],
  ['parq_responses', 'id'],
  ['training_programs', 'id'],
  ['workout_sessions', 'id'],
  ['workout_sets', 'id'],
  ['training_suggestions', 'id'],
  ['meal_plans', 'id'],
  ['meal_plan_items', 'id'],
  ['public_profiles', 'user_id', 'user_id'],
  ['community_ratings', 'id'],
  ['community_comments', 'id', 'user_id'],
  ['community_reports', 'id'],
  ['community_uses', 'dish_id', 'user_id'],
];

const PAGE = 1000; // PostgREST returns at most 1000 rows per request by default.

export async function handler(req: Request, deps: Deps): Promise<Response> {
  if (req.method === 'OPTIONS') return preflight();
  if (req.method !== 'POST') return json(405, { error: 'METHOD_NOT_ALLOWED' });

  const user = deps.userClient(req);
  const { data: auth } = await user.auth.getUser();
  if (!auth?.user?.id) return json(401, { error: 'UNAUTHENTICATED' });

  const userId = auth.user.id;
  const tables: Record<string, unknown[]> = {};
  for (const [table, orderBy, ownerCol] of EXPORT_TABLES) {
    const rows: unknown[] = [];
    for (let from = 0; ; from += PAGE) {
      let q = user.from(table).select('*');
      if (ownerCol) q = q.eq(ownerCol, userId);
      const { data, error } = await q
        .order(orderBy, { ascending: true })
        .range(from, from + PAGE - 1);
      if (error) return json(500, { error: 'EXPORT_FAILED' });
      const page = data ?? [];
      rows.push(...page);
      if (page.length < PAGE) break;
    }
    tables[table] = rows;
  }
  // Own shared dishes (incl. hidden): the public view has no author_id, so a definer RPC lists them.
  const { data: dishes, error: dishError } = await user.rpc('export_my_community_dishes');
  if (dishError) return json(500, { error: 'EXPORT_FAILED' });
  tables.community_dishes = Array.isArray(dishes) ? dishes : [];
  // Follow edges: a definer RPC (people who follow the caller appear without their ids).
  const { data: follows, error: followsError } = await user.rpc('export_my_follows');
  if (followsError) return json(500, { error: 'EXPORT_FAILED' });
  tables.follows = Array.isArray(follows) ? follows : [];
  // Own posted diets, items, ratings and comments (definer RPC; the views carry no author id).
  const { data: diets, error: dietsError } = await user.rpc('export_my_posted_diets');
  if (dietsError) return json(500, { error: 'EXPORT_FAILED' });
  const d = (diets ?? {}) as Record<string, unknown>;
  for (const key of [
    'posted_diets',
    'posted_diet_items',
    'posted_diet_ratings',
    'posted_diet_comments',
  ]) {
    tables[key] = Array.isArray(d[key]) ? (d[key] as unknown[]) : [];
  }
  return json(200, { exported_at: deps.now().toISOString(), tables });
}
