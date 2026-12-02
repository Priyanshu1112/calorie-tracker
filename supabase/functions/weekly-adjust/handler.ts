// POST (body ignored) -> creates this week's adaptive adjustment suggestion; idempotent per week.
import { json, preflight } from '../_shared/http.ts';
import type { SupabaseClient } from '../_shared/supabase.ts';
import { addDays, localToday, weekStartMonday } from '../_shared/dates.ts';
import { weeklyAdjust } from '../_shared/adaptive.ts';
import type { AdjustInput, DayIntake, WeighIn } from '../_shared/adaptive.ts';

export interface Deps {
  userClient(req: Request): SupabaseClient;
  adminClient(): SupabaseClient;
  now(): Date;
}

type ProfileRow = {
  timezone: string;
  sex: 'male' | 'female';
  dob: string;
  height_cm: number;
  activity: AdjustInput['profile']['activity'];
  goal: AdjustInput['profile']['goal'];
  physique_goal: AdjustInput['profile']['physiqueGoal'];
  waist_cm: number | null;
  safety_flags: string[];
};
type TargetRow = { date_from: string; kcal: number | null; hidden: boolean };

export async function handler(req: Request, deps: Deps): Promise<Response> {
  if (req.method === 'OPTIONS') return preflight();
  if (req.method !== 'POST') return json(405, { error: 'METHOD_NOT_ALLOWED' });

  const user = deps.userClient(req);
  const { data: auth } = await user.auth.getUser();
  const userId = auth?.user?.id;
  if (!userId) return json(401, { error: 'UNAUTHENTICATED' });

  const { data: profile, error: pErr } = await user.from('profiles').select('*').maybeSingle<ProfileRow>();
  if (pErr) return json(500, { error: 'PROFILE_READ_FAILED' });
  if (!profile) return json(404, { error: 'NO_PROFILE' });

  const today = localToday(profile.timezone, deps.now());
  const weekStart = weekStartMonday(today);

  // Idempotent: one adjustment per (user, week).
  const { data: existing, error: eErr } = await user
    .from('adjustments')
    .select('*')
    .eq('week_start', weekStart)
    .is('deleted_at', null)
    .limit(1)
    .maybeSingle();
  if (eErr) return json(500, { error: 'ADJUSTMENT_READ_FAILED' });
  if (existing) return json(200, existing);

  const intakeFrom = addDays(weekStart, -7);
  const [logs, status, weights, current, first] = await Promise.all([
    user.from('food_logs').select('date,kcal').gte('date', intakeFrom).lt('date', weekStart).is('deleted_at', null),
    user.from('day_status').select('date,complete').gte('date', intakeFrom).lt('date', weekStart).is('deleted_at', null),
    user
      .from('weights')
      .select('date,kg')
      .gte('date', addDays(weekStart, -28))
      .lte('date', weekStart)
      .is('deleted_at', null),
    user
      .from('targets')
      .select('date_from,kcal,hidden')
      .lte('date_from', today)
      .is('deleted_at', null)
      .order('date_from', { ascending: false })
      .limit(1)
      .maybeSingle<TargetRow>(),
    user
      .from('targets')
      .select('date_from')
      .is('deleted_at', null)
      .order('date_from', { ascending: true })
      .limit(1)
      .maybeSingle<{ date_from: string }>(),
  ]);
  if (logs.error || status.error || weights.error || current.error || first.error) {
    return json(500, { error: 'READ_FAILED' });
  }
  if (!current.data || !first.data) return json(404, { error: 'NO_TARGET' });

  const kcalByDate = new Map<string, number>();
  for (const l of (logs.data ?? []) as { date: string; kcal: number }[]) {
    kcalByDate.set(l.date, (kcalByDate.get(l.date) ?? 0) + Number(l.kcal));
  }
  const completeByDate = new Map<string, boolean>();
  for (const s of (status.data ?? []) as { date: string; complete: boolean }[]) {
    completeByDate.set(s.date, s.complete);
  }
  const intake: DayIntake[] = [];
  for (let i = 0; i < 7; i++) {
    const date = addDays(intakeFrom, i);
    intake.push({ date, kcal: kcalByDate.get(date) ?? 0, complete: completeByDate.get(date) ?? false });
  }
  const weighIns: WeighIn[] = ((weights.data ?? []) as { date: string; kg: number }[]).map((w) => ({
    date: w.date,
    kg: Number(w.kg),
  }));

  let row: Record<string, unknown>;
  if (current.data.hidden || current.data.kcal === null) {
    row = { status: 'no_change', reason: 'SAFETY', old_kcal: null, new_kcal: null, inputs: {} };
  } else {
    const result = weeklyAdjust({
      today: weekStart,
      profile: {
        sex: profile.sex,
        dob: profile.dob,
        heightCm: Number(profile.height_cm),
        activity: profile.activity,
        goal: profile.goal,
        physiqueGoal: profile.physique_goal,
        waistCm: profile.waist_cm === null ? null : Number(profile.waist_cm),
        safetyFlags: profile.safety_flags,
      },
      currentTargetKcal: current.data.kcal,
      firstTargetDate: first.data.date_from,
      intake,
      weighIns,
    });
    row =
      result.status === 'pending'
        ? {
            status: 'pending',
            reason: result.reason,
            old_kcal: result.oldKcal,
            new_kcal: result.newKcal,
            inputs: { ...result.inputs, newMacros: result.newMacros },
          }
        : { status: 'no_change', reason: result.reason, old_kcal: result.oldKcal, new_kcal: null, inputs: result.inputs };
  }

  const { data: saved, error: iErr } = await deps
    .adminClient()
    .from('adjustments')
    .insert({ user_id: userId, week_start: weekStart, ...row })
    .select('*')
    .single();
  if (iErr) return json(500, { error: 'ADJUSTMENT_INSERT_FAILED' });
  return json(200, saved);
}
