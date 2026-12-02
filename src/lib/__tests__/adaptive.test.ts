import { describe, expect, it } from 'vitest';
import { weeklyAdjust } from '../adaptive';
import type { AdjustInput, DayIntake, WeighIn } from '../adaptive';
import { addDays } from '../dates';

const TODAY = '2026-03-02';

const male: AdjustInput['profile'] = {
  sex: 'male',
  dob: '2001-01-01', // 25 y on TODAY
  heightCm: 180,
  activity: 'moderate',
  goal: 'gain',
  physiqueGoal: 'v_taper',
  waistCm: null,
  safetyFlags: [],
};

function intake(days: number, kcal: number, complete = true): DayIntake[] {
  return Array.from({ length: days }, (_, i) => ({ date: addDays(TODAY, -(i + 1)), kcal, complete }));
}

/** 14 daily weigh-ins ending at `endKg` today, moving `perWeek` kg/week (linear). */
function weights(endKg: number, perWeek: number): WeighIn[] {
  return Array.from({ length: 14 }, (_, i) => {
    const back = 13 - i;
    return { date: addDays(TODAY, -back), kg: endKg - (perWeek / 7) * back };
  });
}

function build(over: Partial<AdjustInput> = {}): AdjustInput {
  return {
    today: TODAY,
    profile: male,
    currentTargetKcal: 2815,
    firstTargetDate: addDays(TODAY, -42),
    intake: intake(7, 2815),
    weighIns: weights(65, 0),
    ...over,
  };
}

describe('weeklyAdjust', () => {
  it('1. gain on track -> ON_TRACK', () => {
    const r = weeklyAdjust(build({ weighIns: weights(65, 0.227) }));
    expect(r.status).toBe('no_change');
    expect(r.reason).toBe('ON_TRACK');
    expect(r.inputs.observed as number).toBeCloseTo(2565, 0);
    expect(r.inputs.est as number).toBeCloseTo(2565, 0);
    expect(r.inputs.newTarget as number).toBeCloseTo(2815, 0);
    expect(Math.abs(r.inputs.delta as number)).toBeLessThan(50);
  });

  it('2. gain too slow -> +150, 2965, GAIN_SLOW', () => {
    const r = weeklyAdjust(build());
    expect(r.status).toBe('pending');
    if (r.status !== 'pending') return;
    expect(r.inputs.observed).toBeCloseTo(2815, 6);
    expect(r.inputs.est).toBeCloseTo(2815, 6);
    expect(r.inputs.newTarget).toBeCloseTo(3065, 6);
    expect(r.delta).toBe(150);
    expect(r.newKcal).toBe(2965);
    expect(r.reason).toBe('GAIN_SLOW');
  });

  it('3. gain too fast (+1.0 kg/week) -> negative delta, GAIN_FAST', () => {
    const r = weeklyAdjust(build({ weighIns: weights(65, 1.0) }));
    expect(r.status).toBe('pending');
    if (r.status !== 'pending') return;
    expect(r.delta).toBeLessThan(0);
    expect(r.reason).toBe('GAIN_FAST');
  });

  it('4. only 4 complete days -> NOT_ENOUGH_DATA', () => {
    const r = weeklyAdjust(build({ intake: intake(4, 2815) }));
    expect(r).toMatchObject({ status: 'no_change', reason: 'NOT_ENOUGH_DATA' });
  });

  it('5. only 5 weigh-ins in 14 days -> NOT_ENOUGH_DATA', () => {
    const r = weeklyAdjust(build({ weighIns: weights(65, 0).slice(-5) }));
    expect(r).toMatchObject({ status: 'no_change', reason: 'NOT_ENOUGH_DATA' });
  });

  it('6. all intake days missing -> NOT_ENOUGH_DATA', () => {
    const r = weeklyAdjust(build({ intake: [] }));
    expect(r).toMatchObject({ status: 'no_change', reason: 'NOT_ENOUGH_DATA' });
  });

  it('7. 3 days at 30% of target marked complete are ignored -> NOT_ENOUGH_DATA', () => {
    const low = intake(7, 845).slice(4); // 3 days at 30% of 2815
    const r = weeklyAdjust(build({ intake: [...intake(4, 2815), ...low] }));
    expect(r).toMatchObject({ status: 'no_change', reason: 'NOT_ENOUGH_DATA' });
    // 4 normal + 3 low-kcal days: only the 4 normal count (< 5).
    expect(r.inputs.completeDays).toBe(4);
  });

  it('8. one 5,000 kcal holiday day among 6 normal days -> delta within +/-150', () => {
    const days = intake(7, 2815);
    days[0] = { ...(days[0] as DayIntake), kcal: 5000 };
    const r = weeklyAdjust(build({ intake: days }));
    expect(r.status).toBe('pending');
    if (r.status !== 'pending') return;
    expect(Math.abs(r.delta)).toBeLessThanOrEqual(150);
  });

  it('9. raw weekly spread 2.5 kg -> WEIGHT_SPIKE', () => {
    const w = weights(65, 0);
    w[w.length - 1] = { date: TODAY, kg: 67.5 };
    const r = weeklyAdjust(build({ weighIns: w }));
    expect(r).toMatchObject({ status: 'no_change', reason: 'WEIGHT_SPIKE' });
  });

  it('10. rate cap with small maths delta -> +150, LOSING_TOO_FAST', () => {
    // 80 kg male: BMR 1780, TDEE 2759. avg 1455 + 1.2 kg/week loss -> observed 2775,
    // est 2775, newTarget 0.8 x 2775 = 2220, maths delta = 2220 - 2200 = +20.
    const r = weeklyAdjust(
      build({
        profile: { ...male, dob: '1996-01-01', goal: 'lose' },
        currentTargetKcal: 2200,
        intake: intake(7, 1455),
        weighIns: weights(80, -1.2),
      }),
    );
    expect(r.status).toBe('pending');
    if (r.status !== 'pending') return;
    expect(r.inputs.weeklyChange as number).toBeCloseTo(-1.2, 9);
    expect(r.inputs.newTarget as number).toBeCloseTo(2220, 6);
    expect(r.delta).toBe(150);
    expect(r.reason).toBe('LOSING_TOO_FAST');
    expect(r.newKcal).toBe(2350);
  });

  it('11. first week (fullWeeks 0) -> est equals formula exactly', () => {
    const r = weeklyAdjust(build({ firstTargetDate: addDays(TODAY, -3) }));
    expect(r.inputs.blend).toBe(0);
    expect(r.inputs.formula).toBe(2565);
    expect(r.inputs.est).toBe(r.inputs.formula);
  });

  it('12. 6 weeks, observed 40% above formula -> est = 1.15 x formula', () => {
    const r = weeklyAdjust(build({ intake: intake(7, 3591), weighIns: weights(65, 0) }));
    expect(r.inputs.blend).toBe(1);
    expect(r.inputs.observed as number).toBeCloseTo(1.4 * 2565, 6);
    expect(r.inputs.est as number).toBeCloseTo(1.15 * 2565, 6);
  });

  it('13. never below the floor (female 45 kg, BMI 18.7, lose)', () => {
    const r = weeklyAdjust(
      build({
        profile: {
          sex: 'female',
          dob: '1996-01-01',
          heightCm: 155,
          activity: 'sedentary',
          goal: 'lose',
          physiqueGoal: 'lean',
          waistCm: null,
          safetyFlags: [],
        },
        currentTargetKcal: 1200,
        intake: intake(7, 1200),
        weighIns: weights(45, 0),
      }),
    );
    // Limits floor the result back to 1200 (>= BMR 1108) -> 11b: no_change ON_TRACK.
    expect(r).toMatchObject({ status: 'no_change', reason: 'ON_TRACK', oldKcal: 1200 });
    expect(r.inputs.newKcal as number).toBeGreaterThanOrEqual(1200);
    expect(r.inputs.newKcal as number).toBeGreaterThanOrEqual(1108);
  });

  it('14. safety-flagged -> SAFETY', () => {
    const r = weeklyAdjust(build({ profile: { ...male, safetyFlags: ['medical'] } }));
    expect(r).toMatchObject({ status: 'no_change', reason: 'SAFETY', oldKcal: 2815 });
  });
});
