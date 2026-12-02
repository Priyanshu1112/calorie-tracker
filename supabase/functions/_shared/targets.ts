// Calorie and macro targets. Numbers from the fitness-science skill only.
// Plain TypeScript only (shared by the web app and Deno Edge Functions).
import { ageOn } from './dates.ts';
import { applyLimits, bmi, hasSafetyFlags } from './safety.ts';
import type { Goal, Sex } from './safety.ts';

export type Activity = 'sedentary' | 'light' | 'moderate' | 'very';
export type PhysiqueGoal = 'v_taper' | 'aesthetic' | 'mass' | 'strength' | 'lean' | 'athletic' | 'general';

const ACTIVITY_FACTOR: Record<Activity, number> = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  very: 1.725,
};

const GAIN_OFFSET: Record<PhysiqueGoal, number> = {
  v_taper: 250,
  aesthetic: 250,
  mass: 350,
  strength: 300,
  lean: 250,
  athletic: 250,
  general: 250,
};

const LOSE_FRACTION = 0.2;
const V_TAPER_WAIST_RATIO_LIMIT = 0.5;
const PROTEIN_MIN_PER_KG = 1.6;
const PROTEIN_MAX_PER_KG = 2.2;
const FAT_MIN_PER_KG = 0.6;
const FAT_KCAL_FRACTION = 0.2;

/** Mifflin-St Jeor (1990). Unrounded kcal/day. */
export function bmr(input: { sex: Sex; kg: number; cm: number; age: number }): number {
  const base = 10 * input.kg + 6.25 * input.cm - 5 * input.age;
  return input.sex === 'male' ? base + 5 : base - 161;
}

/** TDEE = BMR x activity factor (1.2 / 1.375 / 1.55 / 1.725), rounded to whole kcal. */
export function tdee(bmrValue: number, activity: Activity): number {
  return Math.round(bmrValue * ACTIVITY_FACTOR[activity]);
}

export interface GoalOffsetInput {
  goal: Goal;
  physiqueGoal: PhysiqueGoal;
  tdee: number;
  waistCm: number | null;
  heightCm: number;
}

/**
 * Goal x physique table (fitness-science): maintain 0; lose round(-0.20 x TDEE);
 * gain +250 / +350 mass / +300 strength; v_taper gain is 0 when waist/height > 0.5
 * (waist null = not high). Limits are applied afterwards by applyLimits.
 */
export function goalOffset(input: GoalOffsetInput): number {
  if (input.goal === 'maintain') return 0;
  if (input.goal === 'lose') return Math.round(-LOSE_FRACTION * input.tdee);
  if (
    input.physiqueGoal === 'v_taper' &&
    input.waistCm !== null &&
    input.waistCm / input.heightCm > V_TAPER_WAIST_RATIO_LIMIT
  ) {
    return 0;
  }
  return GAIN_OFFSET[input.physiqueGoal];
}

export interface Macros {
  protein_g: number;
  fat_g: number;
  carbs_g: number;
}

/**
 * Protein 1.8 g/kg default (range 1.6-2.2, else RangeError); fat = max(0.6 g/kg, 20% of kcal / 9);
 * carbs = (kcal - 4 x protein - 9 x fat) / 4, floor 0. Whole grams (carbs from rounded protein/fat).
 */
export function macros(input: { kcal: number; kg: number; proteinPerKg?: number }): Macros {
  const proteinPerKg = input.proteinPerKg ?? 1.8;
  if (proteinPerKg < PROTEIN_MIN_PER_KG || proteinPerKg > PROTEIN_MAX_PER_KG) {
    throw new RangeError('proteinPerKg must be between 1.6 and 2.2');
  }
  const protein = Math.round(input.kg * proteinPerKg);
  const fat = Math.round(Math.max(FAT_MIN_PER_KG * input.kg, (FAT_KCAL_FRACTION * input.kcal) / 9));
  // Carbs come from the already-rounded protein and fat grams so the displayed numbers add up.
  const carbs = Math.max(0, Math.round((input.kcal - protein * 4 - fat * 9) / 4));
  return { protein_g: protein, fat_g: fat, carbs_g: carbs };
}

export interface TargetsProfile {
  dob: string;
  sex: Sex;
  height_cm: number;
  activity: Activity;
  goal: Goal;
  physique_goal: PhysiqueGoal;
  waist_cm: number | null;
  safety_flags: readonly string[];
}

export interface Targets {
  kcal: number | null;
  protein_g: number | null;
  fat_g: number | null;
  carbs_g: number | null;
  hidden: boolean;
  clampedBy: string[];
}

/**
 * Full pipeline: Mifflin-St Jeor -> TDEE -> goal offset -> hard limits -> macros.
 * Any safety flag -> hidden: true and no numbers (null) are returned.
 * todayDate is the user-local 'YYYY-MM-DD' used for age.
 */
export function computeTargets(profile: TargetsProfile, latestWeightKg: number, todayDate: string): Targets {
  if (hasSafetyFlags(profile.safety_flags)) {
    return { kcal: null, protein_g: null, fat_g: null, carbs_g: null, hidden: true, clampedBy: [] };
  }
  const age = ageOn(profile.dob, todayDate);
  const bmrValue = bmr({ sex: profile.sex, kg: latestWeightKg, cm: profile.height_cm, age });
  const tdeeValue = tdee(bmrValue, profile.activity);
  const offset = goalOffset({
    goal: profile.goal,
    physiqueGoal: profile.physique_goal,
    tdee: tdeeValue,
    waistCm: profile.waist_cm,
    heightCm: profile.height_cm,
  });
  const limited = applyLimits({
    kcal: tdeeValue + offset,
    bmr: bmrValue,
    tdee: tdeeValue,
    sex: profile.sex,
    bmi: bmi(latestWeightKg, profile.height_cm),
    goal: profile.goal,
  });
  const m = macros({ kcal: limited.kcal, kg: latestWeightKg });
  return { kcal: limited.kcal, ...m, hidden: false, clampedBy: limited.clampedBy };
}
