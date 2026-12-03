import { describe, expect, it } from 'vitest';
import {
  BODY_TARGETS,
  auraLevel,
  nextBody,
  onSafeTrack,
  proteinPowerUp,
  rankFor,
  targetHit,
  unlockedAuras,
  unlockedOutfits,
} from '../anime';
import type { BodyParams, BodyStepInput, Goal, PhysiqueGoal } from '../anime';

const ZERO: BodyParams = { shoulder: 0, chest: 0, arm: 0, waist: 0, fat: 0 };
const NOMEASURE = { waist: null, chest: null, arm: null, shoulder: null };
const base: BodyStepInput = {
  prev: ZERO,
  physique: 'v_taper',
  goal: 'lose',
  flagged: false,
  weightKg: 80,
  weeklyChangeKg: -0.5,
  measure: NOMEASURE,
  alreadySteppedThisWeek: false,
};

describe('onSafeTrack', () => {
  it.each([
    ['lose', 80, -0.5, true],
    ['lose', 80, -0.9, false],
    ['lose', 120, -1.0, true],
    ['lose', 120, -1.1, false],
    ['lose', 80, -0.05, false],
    ['gain', 80, 0.3, true],
    ['gain', 80, 0.7, false],
    ['maintain', 80, -0.2, true],
    ['maintain', 80, 0.3, false],
  ] as [Goal, number, number, boolean][])('%s %s kg %s', (g, w, c, exp) => {
    expect(onSafeTrack(g, c, w)).toBe(exp);
  });
  it('null is false', () => expect(onSafeTrack('lose', null, 80)).toBe(false));
});

describe('nextBody', () => {
  it('steps fat -1 only', () => {
    const r = nextBody(base);
    expect(r.stepped).toBe(true);
    expect(r.body).toEqual({ ...ZERO, fat: -1 });
  });
  it('already stepped → unchanged', () => {
    expect(nextBody({ ...base, alreadySteppedThisWeek: true })).toEqual({ body: ZERO, stepped: false });
  });
  it('flagged → unchanged', () => {
    expect(nextBody({ ...base, flagged: true }).stepped).toBe(false);
  });
  it('too-fast loss → unchanged', () => {
    expect(nextBody({ ...base, weeklyChangeKg: -0.9 })).toEqual({ body: ZERO, stepped: false });
  });
  it('prev = target → unchanged', () => {
    const r = nextBody({ ...base, prev: BODY_TARGETS.v_taper });
    expect(r).toEqual({ body: BODY_TARGETS.v_taper, stepped: false });
  });
  it('skips contradicted waist, moves shoulder', () => {
    const r = nextBody({
      ...base,
      physique: 'lean',
      prev: { ...ZERO, fat: -3 },
      measure: { ...NOMEASURE, waist: 2 },
    });
    expect(r.stepped).toBe(true);
    expect(r.body).toEqual({ shoulder: 1, chest: 0, arm: 0, waist: 0, fat: -3 });
  });
  it('property: one param moves, stays in -3..3', () => {
    const physiques = Object.keys(BODY_TARGETS) as PhysiqueGoal[];
    const goals: Goal[] = ['lose', 'gain', 'maintain'];
    const ri = (n: number) => Math.floor(Math.random() * n);
    const rv = () => ri(7) - 3;
    const rm = () => (ri(4) === 0 ? null : ri(9) - 4);
    for (let i = 0; i < 100; i++) {
      const goal = goals[ri(3)] ?? 'lose';
      const input: BodyStepInput = {
        prev: { shoulder: rv(), chest: rv(), arm: rv(), waist: rv(), fat: rv() },
        physique: physiques[ri(physiques.length)] ?? 'general',
        goal,
        flagged: false,
        weightKg: 60 + ri(60),
        weeklyChangeKg: goal === 'lose' ? -0.3 : goal === 'gain' ? 0.3 : 0,
        measure: { waist: rm(), chest: rm(), arm: rm(), shoulder: rm() },
        alreadySteppedThisWeek: false,
      };
      const { body } = nextBody(input);
      const keys = Object.keys(body) as (keyof BodyParams)[];
      const diffs = keys.filter((k) => body[k] !== input.prev[k]);
      expect(diffs.length).toBeLessThanOrEqual(1);
      for (const k of keys) {
        expect(body[k]).toBeGreaterThanOrEqual(-3);
        expect(body[k]).toBeLessThanOrEqual(3);
      }
    }
  });
});

describe('rankFor', () => {
  const r = (d: number, w: number, flagged = false) =>
    rankFor({ completeDaysLast28: d, safeWeeksLast4: w, flagged });
  it('thresholds', () => {
    expect(r(0, 0)).toBe('E');
    expect(r(13, 0)).toBe('E');
    expect(r(14, 0)).toBe('D');
    expect(r(28, 0)).toBe('C');
    expect(r(20, 2)).toBe('B');
    expect(r(19, 2)).toBe('C');
    expect(r(28, 3)).toBe('A');
    expect(r(24, 4)).toBe('S');
  });
  it('flagged → null', () => expect(r(28, 4, true)).toBeNull());
  it('clamps', () => expect(r(40, 9)).toBe('S'));
});

describe('auraLevel', () => {
  const t = (n: number) => Array<boolean>(n).fill(true);
  it('known values', () => {
    expect(auraLevel([])).toBe(0);
    expect(auraLevel(t(7))).toBe(3);
    expect(auraLevel([...t(7), false])).toBe(2);
    expect(auraLevel(t(14))).toBe(4);
    expect(auraLevel([true, false, true])).toBe(1);
  });
});

describe('targetHit', () => {
  it('known values', () => {
    expect(targetHit(2000, 2100, false)).toBe(true);
    expect(targetHit(1800, 2100, false)).toBe(false);
    expect(targetHit(2300, 2100, false)).toBe(true);
    expect(targetHit(2100, 2100, true)).toBe(false);
    expect(targetHit(2100, null, false)).toBe(false);
  });
});

describe('proteinPowerUp', () => {
  it('known values', () => {
    expect(proteinPowerUp(120, 117, false)).toBe(true);
    expect(proteinPowerUp(100, 117, false)).toBe(false);
    expect(proteinPowerUp(120, 117, true)).toBe(false);
    expect(proteinPowerUp(120, null, false)).toBe(false);
  });
});

describe('unlocks', () => {
  it('outfits cumulative', () => {
    expect(unlockedOutfits('C')).toEqual(['tee', 'hoodie', 'gi']);
    expect(unlockedOutfits(null)).toEqual(['tee']);
    expect(unlockedOutfits('S')).toEqual(['tee', 'hoodie', 'gi', 'jacket', 'armor', 'cape']);
  });
  it('auras', () => {
    expect(unlockedAuras(null)).toEqual(['goal']);
    expect(unlockedAuras('D')).toEqual(['goal']);
    expect(unlockedAuras('C')).toEqual(['goal', 'blue', 'green']);
    expect(unlockedAuras('A')).toEqual(['goal', 'blue', 'green', 'gold', 'red']);
    expect(unlockedAuras('S')).toContain('violet');
  });
});
