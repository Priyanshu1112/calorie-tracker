// POST (signed in) -> { exported_at, tables: { <table>: rows[] } } with every row the user owns (RLS applies).
import { json, preflight } from '../_shared/http.ts';
import type { SupabaseClient } from '../_shared/supabase.ts';

export interface Deps {
  userClient(req: Request): SupabaseClient;
  now(): Date;
}

// Table -> column used for a stable page order.
export const EXPORT_TABLES: ReadonlyArray<readonly [string, string]> = [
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
];

const PAGE = 1000; // PostgREST returns at most 1000 rows per request by default.

export async function handler(req: Request, deps: Deps): Promise<Response> {
  if (req.method === 'OPTIONS') return preflight();
  if (req.method !== 'POST') return json(405, { error: 'METHOD_NOT_ALLOWED' });

  const user = deps.userClient(req);
  const { data: auth } = await user.auth.getUser();
  if (!auth?.user?.id) return json(401, { error: 'UNAUTHENTICATED' });

  const tables: Record<string, unknown[]> = {};
  for (const [table, orderBy] of EXPORT_TABLES) {
    const rows: unknown[] = [];
    for (let from = 0; ; from += PAGE) {
      const { data, error } = await user
        .from(table)
        .select('*')
        .order(orderBy, { ascending: true })
        .range(from, from + PAGE - 1);
      if (error) return json(500, { error: 'EXPORT_FAILED' });
      const page = data ?? [];
      rows.push(...page);
      if (page.length < PAGE) break;
    }
    tables[table] = rows;
  }
  return json(200, { exported_at: deps.now().toISOString(), tables });
}
