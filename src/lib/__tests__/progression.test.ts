import { describe, expect, it } from 'vitest';
import {
  EXERCISES,
  deloadDue,
  deloadSets,
  epley1rm,
  isNewPr,
  isStalled,
  personalRecords,
  progressionSuggestion,
  startLoadKg,
  type Exercise,
  type ExerciseSession,
  type TemplateSlot,
} from '../training';

const ex = (id: string): Exercise => {
  const e = EXERCISES.find((x) => x.id === id);
  if (!e) throw new Error(id);
  return e;
};
const sess = (id: string, date: string, kg: number | number[], reps: number[], warm: [number, number][] = []): ExerciseSession => ({
  date,
  exerciseId: id,
  sets: [
    ...warm.map(([k, r]) => ({ kg: k, reps: r, warmup: true })),
    ...reps.map((r, i) => ({ kg: Array.isArray(kg) ? (kg[i] ?? 0) : kg, reps: r, warmup: false })),
  ],
});
const slot = (id: string, sets: number, repMin: number, repMax: number): TemplateSlot => ({
  exerciseId: id, sets, repMin, repMax, restSec: 60,
});

describe('progressionSuggestion', () => {
  const sq = ex('barbell_back_squat');
  const s = slot(sq.id, 3, 8, 12);
  it('load up when all sets hit top at same load', () => {
    expect(progressionSuggestion(sess(sq.id, 'd', 60, [12, 12, 12]), s, sq)).toEqual({
      kind: 'load_up', exerciseId: sq.id, fromKg: 60, toKg: 62.5,
    });
  });
  it('none when a set is short', () => {
    expect(progressionSuggestion(sess(sq.id, 'd', 60, [12, 12, 11]), s, sq).kind).toBe('none');
  });
  it('none when loads differ', () => {
    expect(progressionSuggestion(sess(sq.id, 'd', [60, 60, 57.5], [12, 12, 12]), s, sq).kind).toBe('none');
  });
  it('none with too few work sets', () => {
    expect(progressionSuggestion(sess(sq.id, 'd', 60, [12, 12]), s, sq).kind).toBe('none');
  });
  it('none with no work sets', () => {
    expect(progressionSuggestion(sess(sq.id, 'd', 60, [], [[40, 5]]), s, sq).kind).toBe('none');
  });
  it('ignores warm-up sets', () => {
    expect(progressionSuggestion(sess(sq.id, 'd', 60, [12, 12, 12], [[40, 5]]), s, sq).kind).toBe('load_up');
  });
  it('bodyweight with harder variant', () => {
    const pu = ex('push_up');
    expect(progressionSuggestion(sess(pu.id, 'd', 0, [20, 20, 20]), slot(pu.id, 3, 8, 20), pu)).toEqual({
      kind: 'harder_variant', exerciseId: 'push_up', toExerciseId: 'decline_push_up',
    });
  });
  it('bodyweight without harder adds a set up to max', () => {
    const gb = ex('glute_bridge');
    const l = sess(gb.id, 'd', 0, [20, 20, 20]);
    expect(progressionSuggestion(l, slot(gb.id, 3, 8, 20), gb)).toEqual({ kind: 'add_set', exerciseId: gb.id, toSets: 4 });
    expect(progressionSuggestion(sess(gb.id, 'd', 0, [20, 20, 20, 20]), slot(gb.id, 4, 8, 20), gb).kind).toBe('none');
  });
});

describe('isStalled', () => {
  const a = sess('x', '1', 60, [10, 10, 9]);
  const b = sess('x', '2', 60, [10, 9, 9]);
  it('same load, not more reps', () => {
    expect(isStalled(a, b)).toBe(true);
  });
  it('more reps is not stalled', () => {
    expect(isStalled(b, sess('x', '3', 60, [10, 10, 10]))).toBe(false);
  });
  it('different load is not stalled', () => {
    expect(isStalled(sess('x', '1', 60, [10, 10, 10]), sess('x', '2', 62.5, [10, 10, 10]))).toBe(false);
  });
});

describe('deloadDue', () => {
  const programStart = '2027-01-04';
  const none: ExerciseSession[] = [];
  it('week 6 and 12', () => {
    expect(deloadDue({ programStart, weekStart: '2027-02-08', history: none })).toEqual({ due: true, reason: 'week6' });
    expect(deloadDue({ programStart, weekStart: '2027-03-22', history: none })).toEqual({ due: true, reason: 'week6' });
  });
  it('week 5 and 11 not due', () => {
    expect(deloadDue({ programStart, weekStart: '2027-02-01', history: none }).due).toBe(false);
    expect(deloadDue({ programStart, weekStart: '2027-03-15', history: none })).toEqual({ due: false, reason: null });
  });
  it('two stalled sessions in a row', () => {
    const history = [
      sess('x', '2027-01-05', 60, [10, 10, 9]),
      sess('x', '2027-01-12', 60, [10, 9, 9]),
      sess('x', '2027-01-19', 60, [10, 9, 9]),
    ];
    expect(deloadDue({ programStart, weekStart: '2027-01-18', history })).toEqual({ due: true, reason: 'stalled' });
  });
});

describe('deloadSets', () => {
  it('floors at 60%, min 1', () => {
    expect([3, 4, 5, 1].map(deloadSets)).toEqual([1, 2, 3, 1]);
  });
});

describe('epley1rm', () => {
  it('known values', () => {
    expect(epley1rm(60, 8)).toBe(76);
    expect(epley1rm(100, 1)).toBe(103.5);
    expect(epley1rm(80, 12)).toBeNull();
    expect(epley1rm(50, 0)).toBeNull();
  });
});

describe('personalRecords / isNewPr', () => {
  const sq = ex('barbell_back_squat');
  it('first session is never a PR', () => {
    const before = personalRecords([], sq);
    const after = personalRecords([sess(sq.id, '1', 60, [8])], sq);
    expect(before).toEqual({ heaviestKg: null, bestE1rm: null, mostReps: null });
    expect(isNewPr(before, after)).toBe(false);
  });
  it('heavier load is a PR', () => {
    const h1 = [sess(sq.id, '1', 60, [8])];
    const h2 = [...h1, sess(sq.id, '2', 62.5, [8])];
    expect(personalRecords(h1, sq)).toEqual({ heaviestKg: 60, bestE1rm: 76, mostReps: null });
    expect(isNewPr(personalRecords(h1, sq), personalRecords(h2, sq))).toBe(true);
    expect(isNewPr(personalRecords(h2, sq), personalRecords(h2, sq))).toBe(false);
  });
  it('bodyweight tracks most reps; warm-ups ignored', () => {
    const pu = ex('push_up');
    const h1 = [sess(pu.id, '1', 0, [15])];
    const h2 = [...h1, sess(pu.id, '2', 0, [18])];
    expect(personalRecords(h1, pu)).toEqual({ heaviestKg: null, bestE1rm: null, mostReps: 15 });
    expect(isNewPr(personalRecords(h1, pu), personalRecords(h2, pu))).toBe(true);
    expect(personalRecords([sess(sq.id, '1', 60, [], [[100, 5]])], sq).heaviestKg).toBeNull();
  });
});

describe('startLoadKg', () => {
  it('known values', () => {
    expect(startLoadKg(ex('barbell_back_squat'))).toBe(20);
    expect(startLoadKg(ex('dumbbell_curl'))).toBe(5);
    expect(startLoadKg(ex('push_up'))).toBe(0);
    expect(startLoadKg(ex('lat_pulldown'))).toBeNull();
    expect(startLoadKg(ex('barbell_curl'))).toBe(20);
  });
});
