// POST { overrideKcal?: number } -> computes and stores a new target for the signed-in user.
import { json, preflight } from '../_shared/http.ts';
import type { SupabaseClient } from '../_shared/supabase.ts';
import { ageOn, localToday } from '../_shared/dates.ts';
import { applyLimits, bmi } from '../_shared/safety.ts';
import { bmr, computeTargets, macros, tdee } from '../_shared/targets.ts';
import type { TargetsProfile } from '../_shared/targets.ts';

export interface Deps {
  userClient(req: Request): SupabaseClient;
  adminClient(): SupabaseClient;
  now(): Date;
}

type ProfileRow = TargetsProfile & { timezone: string };

async function readOverride(req: Request): Promise<number | null | 'INVALID'> {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return null; // no or unreadable body: no override
  }
  if (typeof body !== 'object' || body === null || !('overrideKcal' in body)) return null;
  const v = (body as { overrideKcal: unknown }).overrideKcal;
  if (v === undefined || v === null) return null;
  return typeof v === 'number' && Number.isFinite(v) ? v : 'INVALID';
}

export async function handler(req: Request, deps: Deps): Promise<Response> {
  if (req.method === 'OPTIONS') return preflight();
  if (req.method !== 'POST') return json(405, { error: 'METHOD_NOT_ALLOWED' });

  const user = deps.userClient(req);
  const { data: auth } = await user.auth.getUser();
  const userId = auth?.user?.id;
  if (!userId) return json(401, { error: 'UNAUTHENTICATED' });

  const override = await readOverride(req);
  if (override === 'INVALID') return json(400, { error: 'INVALID_OVERRIDE' });

  const { data: profile, error: pErr } = await user.from('profiles').select('*').maybeSingle<ProfileRow>();
  if (pErr) return json(500, { error: 'PROFILE_READ_FAILED' });
  if (!profile) return json(404, { error: 'NO_PROFILE' });

  const { data: weight, error: wErr } = await user
    .from('weights')
    .select('kg')
    .is('deleted_at', null)
    .order('date', { ascending: false })
    .limit(1)
    .maybeSingle<{ kg: number }>();
  if (wErr) return json(500, { error: 'WEIGHT_READ_FAILED' });
  if (!weight) return json(400, { error: 'NO_WEIGHT' });
  const weightKg = Number(weight.kg);

  const today = localToday(profile.timezone, deps.now());
  const computed = computeTargets(profile, weightKg, today);

  let row: Record<string, unknown>;
  let clampedBy = computed.clampedBy;
  if (computed.hidden) {
    // Safety-flagged: no numbers at all, even when an override was sent.
    row = { kcal: null, protein_g: null, fat_g: null, carbs_g: null, hidden: true, source: 'formula' };
    clampedBy = [];
  } else if (override !== null) {
    const bmrValue = bmr({ sex: profile.sex, kg: weightKg, cm: profile.height_cm, age: ageOn(profile.dob, today) });
    const tdeeValue = tdee(bmrValue, profile.activity);
    const limited = applyLimits({
      kcal: override,
      bmr: bmrValue,
      tdee: tdeeValue,
      sex: profile.sex,
      bmi: bmi(weightKg, profile.height_cm),
      goal: profile.goal,
    });
    clampedBy = limited.clampedBy;
    row = { kcal: limited.kcal, ...macros({ kcal: limited.kcal, kg: weightKg }), hidden: false, source: 'manual' };
  } else {
    row = {
      kcal: computed.kcal,
      protein_g: computed.protein_g,
      fat_g: computed.fat_g,
      carbs_g: computed.carbs_g,
      hidden: false,
      source: 'formula',
    };
  }

  const { data: target, error: iErr } = await deps
    .adminClient()
    .from('targets')
    .insert({ user_id: userId, date_from: today, ...row })
    .select('*')
    .single();
  if (iErr) return json(500, { error: 'TARGET_INSERT_FAILED' });
  return json(200, { target, clampedBy });
}
