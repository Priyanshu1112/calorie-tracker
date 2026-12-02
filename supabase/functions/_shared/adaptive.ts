// Weekly adaptive calorie adjustment. Implements PLAN.md section 6.4 / fitness-science exactly.
// Plain TypeScript only (shared by the web app and Deno Edge Functions).
import { addDays, ageOn, daysBetween } from './dates.ts';
import { applyLimits, bmi } from './safety.ts';
import { bmr, goalOffset, macros, tdee } from './targets.ts';
import type { Activity, PhysiqueGoal } from './targets.ts';
import { regressionSlopePerDay } from './trend.ts';

export type DayIntake = { date: string; kcal: number; complete: boolean };
export type WeighIn = { date: string; kg: number };
export type AdjustInput = {
  today: string; // user-local date, the Monday the check-in runs
  profile: {
    sex: 'male' | 'female';
    dob: string;
    heightCm: number;
    activity: Activity;
    goal: 'gain' | 'lose' | 'maintain';
    physiqueGoal: PhysiqueGoal;
    waistCm: number | null;
    safetyFlags: string[];
  };
  currentTargetKcal: number;
  firstTargetDate: string; // date_from of the user's first target row
  intake: DayIntake[]; // last 7 days (today-7 .. today-1)
  weighIns: WeighIn[]; // last 28 days, raw
};
export type AdjustResult =
  | {
      status: 'no_change';
      reason: 'SAFETY' | 'NOT_ENOUGH_DATA' | 'WEIGHT_SPIKE' | 'ON_TRACK';
      oldKcal: number;
      inputs: Record<string, unknown>;
    }
  | {
      status: 'pending';
      reason:
        'GAIN_SLOW' | 'GAIN_FAST' | 'LOSE_SLOW' | 'LOSE_FAST_DELTA' | 'LOSING_TOO_FAST' | 'ADJUST';
      oldKcal: number;
      newKcal: number;
      delta: number;
      newMacros: { protein_g: number; fat_g: number; carbs_g: number };
      inputs: Record<string, unknown>;
    };

const MIN_COMPLETE_DAYS = 5;
const MIN_COMPLETE_KCAL_FRACTION = 0.5;
const MIN_RECENT_WEIGH_INS = 6;
const WEIGH_IN_WINDOW_DAYS = 14;
const SPREAD_WINDOW_DAYS = 7;
const MAX_WEEK_SPREAD_KG = 2.0;
const KCAL_PER_KG = 7700;
const BLEND_WEEKS = 4;
const OBSERVED_CLAMP = 0.15;
const STEP_CLAMP = 150;
const MIN_STEP = 50;
const LOSS_CAP_FRACTION = 0.01;
const LOSS_CAP_MAX_KG = 1;

function clamp(x: number, lo: number, hi: number): number {
  return Math.min(Math.max(x, lo), hi);
}

/** Weekly adaptive adjustment (PLAN.md 6.4); steps run in the documented order. */
export function weeklyAdjust(input: AdjustInput): AdjustResult {
  const { today, profile, currentTargetKcal } = input;

  // 0. Any safety flag: never adjust.
  if (profile.safetyFlags.length > 0) {
    return { status: 'no_change', reason: 'SAFETY', oldKcal: currentTargetKcal, inputs: {} };
  }

  // 1. Enough complete days and recent weigh-ins?
  const complete = input.intake.filter(
    (d) => d.complete && d.kcal >= MIN_COMPLETE_KCAL_FRACTION * currentTargetKcal,
  );
  const recentFrom = addDays(today, -WEIGH_IN_WINDOW_DAYS);
  const recentWeighIns = input.weighIns.filter((w) => w.date >= recentFrom);
  if (complete.length < MIN_COMPLETE_DAYS || recentWeighIns.length < MIN_RECENT_WEIGH_INS) {
    return {
      status: 'no_change',
      reason: 'NOT_ENOUGH_DATA',
      oldKcal: currentTargetKcal,
      inputs: { completeDays: complete.length, recentWeighIns: recentWeighIns.length },
    };
  }

  // 2. Raw weekly spread too large (likely water/illness): skip.
  const weekFrom = addDays(today, -SPREAD_WINDOW_DAYS);
  const weekKg = input.weighIns.filter((w) => w.date >= weekFrom).map((w) => w.kg);
  if (weekKg.length > 0) {
    const spread = Math.max(...weekKg) - Math.min(...weekKg);
    if (spread > MAX_WEEK_SPREAD_KG) {
      return {
        status: 'no_change',
        reason: 'WEIGHT_SPIKE',
        oldKcal: currentTargetKcal,
        inputs: { completeDays: complete.length, spreadKg: spread },
      };
    }
  }

  // 3. Weekly change = least-squares slope of the last 14 days of raw weigh-ins x 7.
  const slope = regressionSlopePerDay(recentWeighIns);
  const weeklyChange = (slope ?? 0) * 7;

  // 4. Average intake of complete days.
  const avgIntake = complete.reduce((a, d) => a + d.kcal, 0) / complete.length;

  // 5. Observed TDEE (7700 kcal per kg).
  const observed = avgIntake - (weeklyChange * KCAL_PER_KG) / 7;

  // 6. Formula TDEE at the latest bodyweight (Mifflin-St Jeor x activity).
  const latest = recentWeighIns.reduce((a, b) => (b.date >= a.date ? b : a));
  const bodyweight = latest.kg;
  const age = ageOn(profile.dob, today);
  const bmrValue = bmr({ sex: profile.sex, kg: bodyweight, cm: profile.heightCm, age });
  const formula = tdee(bmrValue, profile.activity);

  // 7. Blend formula and observed over 4 weeks; observed clamped to +/-15% of formula.
  const fullWeeks = Math.floor(daysBetween(input.firstTargetDate, today) / 7);
  const blend = Math.min(fullWeeks / BLEND_WEEKS, 1);
  const est =
    (1 - blend) * formula +
    blend * clamp(observed, (1 - OBSERVED_CLAMP) * formula, (1 + OBSERVED_CLAMP) * formula);

  // 8. New target and step clamp +/-150.
  const newTarget =
    est +
    goalOffset({
      goal: profile.goal,
      physiqueGoal: profile.physiqueGoal,
      tdee: est,
      waistCm: profile.waistCm,
      heightCm: profile.heightCm,
    });
  let delta = clamp(Math.round(newTarget - currentTargetKcal), -STEP_CLAMP, STEP_CLAMP);

  // 9. Loss-rate cap: losing faster than min(1% bodyweight, 1 kg) per week -> +150.
  let tooFast = false;
  if (
    profile.goal === 'lose' &&
    weeklyChange < -Math.min(LOSS_CAP_FRACTION * bodyweight, LOSS_CAP_MAX_KG)
  ) {
    delta = STEP_CLAMP;
    tooFast = true;
  }

  const inputs: Record<string, unknown> = {
    completeDays: complete.length,
    weeklyChange,
    avgIntake,
    observed,
    formula,
    blend,
    est,
    newTarget,
    delta,
  };

  // 10. Small change: leave the target alone.
  if (Math.abs(delta) < MIN_STEP) {
    return { status: 'no_change', reason: 'ON_TRACK', oldKcal: currentTargetKcal, inputs };
  }

  // 11. Hard limits, then macros.
  const newKcal = applyLimits({
    kcal: currentTargetKcal + delta,
    bmr: bmrValue,
    tdee: formula,
    sex: profile.sex,
    bmi: bmi(bodyweight, profile.heightCm),
    goal: profile.goal,
  }).kcal;

  // 11b. Limits pushed the target back to the current one: nothing to change.
  if (newKcal === currentTargetKcal) {
    return {
      status: 'no_change',
      reason: 'ON_TRACK',
      oldKcal: currentTargetKcal,
      inputs: { ...inputs, newKcal },
    };
  }
  const newMacros = macros({ kcal: newKcal, kg: bodyweight });

  // 12. Reason.
  let reason:
    'GAIN_SLOW' | 'GAIN_FAST' | 'LOSE_SLOW' | 'LOSE_FAST_DELTA' | 'LOSING_TOO_FAST' | 'ADJUST';
  if (tooFast) reason = 'LOSING_TOO_FAST';
  else if (profile.goal === 'gain') reason = delta > 0 ? 'GAIN_SLOW' : 'GAIN_FAST';
  else if (profile.goal === 'lose') reason = delta < 0 ? 'LOSE_SLOW' : 'LOSE_FAST_DELTA';
  else reason = 'ADJUST';

  return {
    status: 'pending',
    reason,
    oldKcal: currentTargetKcal,
    newKcal,
    delta,
    newMacros,
    inputs,
  };
}
