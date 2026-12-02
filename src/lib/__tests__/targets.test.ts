import { describe, expect, it } from 'vitest';
import { bmr, computeTargets, goalOffset, macros, tdee } from '../targets';
import type { TargetsProfile } from '../targets';

describe('bmr', () => {
  it('male 65 kg, 180 cm, 25 y = 1655', () => {
    expect(bmr({ sex: 'male', kg: 65, cm: 180, age: 25 })).toBe(1655);
  });
  it('female 50 kg, 160 cm, 30 y = 1189', () => {
    expect(bmr({ sex: 'female', kg: 50, cm: 160, age: 30 })).toBe(1189);
  });
  it('differs by 166 between sexes for equal inputs', () => {
    const a = bmr({ sex: 'male', kg: 70, cm: 170, age: 40 });
    const b = bmr({ sex: 'female', kg: 70, cm: 170, age: 40 });
    expect(a - b).toBe(166);
  });
});

describe('tdee', () => {
  it('1655 x moderate = 2565', () => {
    expect(tdee(1655, 'moderate')).toBe(2565);
  });
  it('uses all four factors', () => {
    expect(tdee(1000, 'sedentary')).toBe(1200);
    expect(tdee(1000, 'light')).toBe(1375);
    expect(tdee(1000, 'very')).toBe(1725);
  });
  it('rounds to a whole number', () => {
    expect(Number.isInteger(tdee(1189, 'sedentary'))).toBe(true);
  });
});

describe('goalOffset', () => {
  const t = 2565;
  const mk = (goal: 'maintain' | 'lose' | 'gain', physiqueGoal: Parameters<typeof goalOffset>[0]['physiqueGoal']) =>
    goalOffset({ goal, physiqueGoal, tdee: t, waistCm: null, heightCm: 180 });

  it('gain + mass = 350', () => expect(mk('gain', 'mass')).toBe(350));
  it('gain + strength = 300', () => expect(mk('gain', 'strength')).toBe(300));
  it('gain + lean/athletic/general = 250', () => {
    expect(mk('gain', 'lean')).toBe(250);
    expect(mk('gain', 'athletic')).toBe(250);
    expect(mk('gain', 'general')).toBe(250);
  });
  it('gain + v_taper/aesthetic = 250', () => {
    expect(mk('gain', 'v_taper')).toBe(250);
    expect(mk('gain', 'aesthetic')).toBe(250);
  });
  it('maintain = 0 for any physique', () => {
    for (const p of ['v_taper', 'aesthetic', 'mass', 'strength', 'lean', 'athletic', 'general'] as const) {
      expect(mk('maintain', p)).toBe(0);
    }
  });
  it('lose + v_taper = round(-0.2 x tdee)', () => {
    expect(mk('lose', 'v_taper')).toBe(Math.round(-0.2 * t));
    expect(mk('lose', 'v_taper')).toBe(-513);
  });
  it('v_taper with waist 95 / height 180 (0.53) = 0', () => {
    expect(goalOffset({ goal: 'gain', physiqueGoal: 'v_taper', tdee: t, waistCm: 95, heightCm: 180 })).toBe(0);
  });
  it('v_taper with waist 85 / height 180 (0.47) = 250', () => {
    expect(goalOffset({ goal: 'gain', physiqueGoal: 'v_taper', tdee: t, waistCm: 85, heightCm: 180 })).toBe(250);
  });
  it('waist ratio exactly 0.5 is not high', () => {
    expect(goalOffset({ goal: 'gain', physiqueGoal: 'v_taper', tdee: t, waistCm: 90, heightCm: 180 })).toBe(250);
  });
});

describe('macros', () => {
  it('2815 kcal, 65 kg: protein 117, fat 63, carbs 445', () => {
    expect(macros({ kcal: 2815, kg: 65 })).toEqual({ protein_g: 117, fat_g: 63, carbs_g: 445 });
  });
  it('fat uses 0.6 g/kg when higher than 20% of kcal', () => {
    expect(macros({ kcal: 1200, kg: 100 }).fat_g).toBe(60);
  });
  it('carbs floor at 0', () => {
    expect(macros({ kcal: 500, kg: 100 }).carbs_g).toBe(0);
  });
  it('custom protein per kg', () => {
    expect(macros({ kcal: 2500, kg: 80, proteinPerKg: 2.0 }).protein_g).toBe(160);
  });
  it('rejects protein outside 1.6-2.2', () => {
    expect(() => macros({ kcal: 2500, kg: 80, proteinPerKg: 1.5 })).toThrow(RangeError);
    expect(() => macros({ kcal: 2500, kg: 80, proteinPerKg: 2.3 })).toThrow(RangeError);
  });
});

describe('computeTargets', () => {
  const maleProfile: TargetsProfile = {
    dob: '2000-06-15',
    sex: 'male',
    height_cm: 180,
    activity: 'moderate',
    goal: 'gain',
    physique_goal: 'v_taper',
    waist_cm: null,
    safety_flags: [],
  };
  const today = '2026-01-10'; // age 25

  it('male 65 kg v_taper gain = 2815 kcal / 117 / 63 / 445', () => {
    expect(computeTargets(maleProfile, 65, today)).toEqual({
      kcal: 2815,
      protein_g: 117,
      fat_g: 63,
      carbs_g: 445,
      hidden: false,
      clampedBy: [],
    });
  });

  it('female 50 kg / 160 cm / 30 y sedentary lose/lean floors at 1200', () => {
    const r = computeTargets(
      {
        dob: '1995-01-01',
        sex: 'female',
        height_cm: 160,
        activity: 'sedentary',
        goal: 'lose',
        physique_goal: 'lean',
        waist_cm: null,
        safety_flags: [],
      },
      50,
      '2026-01-10',
    );
    expect(r.kcal).toBe(1200);
    expect(r.clampedBy).toContain('FLOOR');
    expect((1427 - (r.kcal ?? 0)) / 1427).toBeLessThanOrEqual(0.25);
  });

  it('safety_flags [eating_disorder] -> hidden, no numbers', () => {
    const r = computeTargets({ ...maleProfile, safety_flags: ['eating_disorder'] }, 65, today);
    expect(r.hidden).toBe(true);
    expect(r.kcal).toBeNull();
  });

  it('gain + mass adds +350 (within the +500 cap)', () => {
    const r = computeTargets({ ...maleProfile, physique_goal: 'mass' }, 65, today);
    expect(r.kcal).toBe(2565 + 350);
  });

  it('age is derived from dob and todayDate (day before 26th birthday is still 25)', () => {
    const a = computeTargets(maleProfile, 65, '2026-06-14');
    const b = computeTargets(maleProfile, 65, '2026-06-15');
    expect((a.kcal ?? 0) - (b.kcal ?? 0)).toBe(Math.round(1655 * 1.55) - Math.round(1650 * 1.55));
  });
});
