import { describe, expect, it } from 'vitest';
import {
  DOCTOR_MESSAGE,
  UNDER_18_MESSAGE,
  applyLimits,
  bmi,
  hasSafetyFlags,
  validateOnboarding,
} from '../safety';

describe('bmi', () => {
  it('computes kg / m^2', () => {
    expect(bmi(81, 180)).toBeCloseTo(25, 5);
  });
  it('flags 17.9 for 58 kg / 180 cm', () => {
    expect(bmi(58, 180)).toBeCloseTo(17.9, 1);
  });
  it('throws on non-positive input', () => {
    expect(() => bmi(0, 180)).toThrow(RangeError);
    expect(() => bmi(60, -1)).toThrow(RangeError);
  });
});

describe('hasSafetyFlags', () => {
  it('is true for eating_disorder', () => {
    expect(hasSafetyFlags(['eating_disorder'])).toBe(true);
  });
  it('is false for empty', () => {
    expect(hasSafetyFlags([])).toBe(false);
  });
  it('fixed text is word for word', () => {
    expect(DOCTOR_MESSAGE.startsWith('Based on your answers, please talk to a doctor')).toBe(true);
    expect(UNDER_18_MESSAGE).toBe('This app is for people aged 18 and over.');
  });
});

describe('applyLimits', () => {
  const base = { bmr: 1655, tdee: 2565, sex: 'male' as const, bmi: 22, goal: 'gain' as const };
  it('passes a normal value through', () => {
    expect(applyLimits({ ...base, kcal: 2815 })).toEqual({ kcal: 2815, clampedBy: [] });
  });
  it('clamps surplus +700 to tdee + 500', () => {
    expect(applyLimits({ ...base, kcal: 2565 + 700 })).toEqual({ kcal: 3065, clampedBy: ['MAX_SURPLUS'] });
  });
  it('clamps deficit to 25% of tdee', () => {
    const r = applyLimits({ ...base, goal: 'lose', kcal: 1500 });
    expect(r.kcal).toBe(Math.ceil(2565 * 0.75));
    expect(r.clampedBy).toContain('MAX_DEFICIT');
  });
  it('applies the floor max(BMR, 1200) for a woman', () => {
    const r = applyLimits({ kcal: 1142, bmr: 1189, tdee: 1427, sex: 'female', bmi: 19.5, goal: 'lose' });
    expect(r.kcal).toBe(1200);
    expect(r.clampedBy).toContain('FLOOR');
    expect((1427 - r.kcal) / 1427).toBeLessThanOrEqual(0.25);
  });
  it('uses BMR when it exceeds the sex floor', () => {
    const r = applyLimits({ kcal: 1600, bmr: 1700, tdee: 1900, sex: 'male', bmi: 22, goal: 'lose' });
    expect(r.kcal).toBe(1700);
  });
  it('never returns kcal < tdee when BMI < 18.5', () => {
    const r = applyLimits({ kcal: 1500, bmr: 1300, tdee: 1800, sex: 'female', bmi: 17.9, goal: 'lose' });
    expect(r.kcal).toBeGreaterThanOrEqual(1800);
    expect(r.clampedBy).toContain('LOW_BMI_NO_DEFICIT');
  });
});

describe('validateOnboarding', () => {
  it('accepts a normal adult', () => {
    expect(validateOnboarding({ age: 25, kg: 70, cm: 175, goal: 'lose' })).toEqual({ ok: true });
  });
  it('blocks BMI 17.9 + lose', () => {
    const r = validateOnboarding({ age: 25, kg: 58, cm: 180, goal: 'lose' });
    expect(r).toEqual({ ok: false, errors: { goal: 'LOSE_BLOCKED_LOW_BMI' } });
  });
  it('allows BMI 17.9 + gain', () => {
    expect(validateOnboarding({ age: 25, kg: 58, cm: 180, goal: 'gain' })).toEqual({ ok: true });
  });
  it('blocks age 17 and accepts 18', () => {
    expect(validateOnboarding({ age: 17, kg: 70, cm: 175, goal: 'gain' })).toEqual({
      ok: false,
      errors: { age: UNDER_18_MESSAGE },
    });
    expect(validateOnboarding({ age: 18, kg: 70, cm: 175, goal: 'gain' })).toEqual({ ok: true });
  });
  it('rejects non-positive weight and height', () => {
    const r = validateOnboarding({ age: 30, kg: 0, cm: -5, goal: 'lose' });
    expect(r.ok).toBe(false);
  });
});
