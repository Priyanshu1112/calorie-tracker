// Safety rules and fixed texts. Numbers from the fitness-science skill only.
// Plain TypeScript only (shared by the web app and Deno Edge Functions).

export type Sex = 'male' | 'female';
export type Goal = 'maintain' | 'lose' | 'gain';

export const MIN_AGE = 18;
export const BMI_MIN_FOR_DEFICIT = 18.5;
export const MAX_DEFICIT_FRACTION = 0.25;
export const MAX_SURPLUS_KCAL = 500;
export const KCAL_FLOOR: Record<Sex, number> = { male: 1500, female: 1200 };

export const SAFETY_FLAGS = ['medical', 'pregnancy', 'eating_disorder'] as const;

export const DOCTOR_MESSAGE =
  "Based on your answers, please talk to a doctor before changing your diet or training. We won't show calorie targets, but you can still log food and weight.";
export const HELPLINE_MESSAGE = 'Need someone to talk to? Tele-MANAS helpline: 14416';
export const UNDER_18_MESSAGE = 'This app is for people aged 18 and over.';
export const FOOTER_MESSAGE = 'Not medical advice.';

/** BMI = kg / (m^2) (WHO definition). Unrounded. */
export function bmi(kg: number, cm: number): number {
  if (!(kg > 0) || !(cm > 0)) {
    throw new RangeError('kg and cm must be positive');
  }
  const m = cm / 100;
  return kg / (m * m);
}

/** True when any safety flag is set: no kcal number is stored or shown (fitness-science hard limits). */
export function hasSafetyFlags(flags: readonly string[]): boolean {
  return flags.length > 0;
}

export interface LimitsInput {
  kcal: number;
  bmr: number;
  tdee: number;
  sex: Sex;
  bmi: number;
  goal: Goal;
}

export interface LimitsResult {
  kcal: number;
  clampedBy: string[];
}

/**
 * Hard safety limits (fitness-science): surplus <= +500; deficit <= 25% of TDEE;
 * kcal >= max(BMR, 1500 male / 1200 female); BMI < 18.5 -> no deficit.
 * The floor and the BMI rule win over the deficit cap because they only raise kcal.
 * Output is whole kcal.
 */
export function applyLimits(input: LimitsInput): LimitsResult {
  const { bmr, tdee, sex } = input;
  const clampedBy: string[] = [];
  let kcal = Math.round(input.kcal);

  const maxKcal = tdee + MAX_SURPLUS_KCAL;
  if (kcal > maxKcal) {
    kcal = maxKcal;
    clampedBy.push('MAX_SURPLUS');
  }

  const minByDeficit = Math.ceil(tdee * (1 - MAX_DEFICIT_FRACTION));
  if (kcal < minByDeficit) {
    kcal = minByDeficit;
    clampedBy.push('MAX_DEFICIT');
  }

  const floor = Math.ceil(Math.max(bmr, KCAL_FLOOR[sex]));
  if (kcal < floor) {
    kcal = floor;
    clampedBy.push('FLOOR');
  }

  if (input.bmi < BMI_MIN_FOR_DEFICIT && kcal < tdee) {
    kcal = tdee;
    clampedBy.push('LOW_BMI_NO_DEFICIT');
  }

  return { kcal, clampedBy };
}

export interface OnboardingInput {
  age: number;
  kg: number;
  cm: number;
  goal: Goal;
}

export type OnboardingResult = { ok: true } | { ok: false; errors: Record<string, string> };

/** Onboarding checks: age >= 18 (UNDER_18_MESSAGE), BMI < 18.5 with goal 'lose' -> LOSE_BLOCKED_LOW_BMI. */
export function validateOnboarding(input: OnboardingInput): OnboardingResult {
  const errors: Record<string, string> = {};

  if (!Number.isFinite(input.age) || input.age < MIN_AGE) {
    errors.age = UNDER_18_MESSAGE;
  }
  if (!(input.kg > 0)) errors.kg = 'INVALID_WEIGHT';
  if (!(input.cm > 0)) errors.cm = 'INVALID_HEIGHT';

  if (!errors.kg && !errors.cm && input.goal === 'lose' && bmi(input.kg, input.cm) < BMI_MIN_FOR_DEFICIT) {
    errors.goal = 'LOSE_BLOCKED_LOW_BMI';
  }

  return Object.keys(errors).length === 0 ? { ok: true } : { ok: false, errors };
}
