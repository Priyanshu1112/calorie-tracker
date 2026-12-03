// Training progression logic (pure; suggestions only, nothing here writes data).
// Numbers come from the fitness-science skill "Training (v0.2)".
// Sources: ACSM 2009 (Med Sci Sports Exerc 41:687-708), Bell 2023 (Sports Med Open 9:87),
// Epley 1985 (1RM formula).

import { daysBetween, weekStartMonday } from '../dates.ts';
import type { Exercise } from './exercises.ts';
import type { TemplateSlot } from './templates.ts';

export interface LoggedSet {
  kg: number;
  reps: number;
  warmup: boolean;
}
/** One exercise in one finished session. */
export interface ExerciseSession {
  date: string;
  exerciseId: string;
  sets: LoggedSet[];
}
export type Suggestion =
  | { kind: 'load_up'; exerciseId: string; fromKg: number; toKg: number }
  | { kind: 'harder_variant'; exerciseId: string; toExerciseId: string }
  | { kind: 'add_set'; exerciseId: string; toSets: number }
  | { kind: 'none'; exerciseId: string };

export interface PRs {
  heaviestKg: number | null;
  bestE1rm: number | null;
  mostReps: number | null;
}

const LOAD_STEP_KG = 2.5; // fixed step, PLAN section 4 (ACSM 2009 suggests 2-10%)
const DELOAD_FACTOR = 0.6; // volume reduced ~40%, load kept (Bell 2023)

const round1 = (n: number): number => Math.round(n * 10) / 10;

/** Non-warm-up sets. */
export function workSets(s: ExerciseSession): LoggedSet[] {
  return s.sets.filter((x) => !x.warmup);
}

function singleLoad(sets: LoggedSet[]): number | null {
  const first = sets[0];
  if (!first) return null;
  const kg = first.kg;
  return sets.every((x) => x.kg === kg) ? kg : null;
}

/**
 * Double progression (ACSM 2009): progressed when EVERY work set reached the top of the
 * rep range at the same load and the slot's set count was done. Suggestion only.
 */
export function progressionSuggestion(
  last: ExerciseSession,
  slot: TemplateSlot,
  ex: Exercise,
  maxSets = 4,
): Suggestion {
  const none: Suggestion = { kind: 'none', exerciseId: ex.id };
  const sets = workSets(last);
  const kg = singleLoad(sets);
  if (kg === null) return none;
  if (sets.length < slot.sets || !sets.every((s) => s.reps >= slot.repMax)) return none;
  if (ex.kind !== 'bodyweight') {
    return { kind: 'load_up', exerciseId: ex.id, fromKg: kg, toKg: round1(kg + LOAD_STEP_KG) };
  }
  if (ex.harderId) return { kind: 'harder_variant', exerciseId: ex.id, toExerciseId: ex.harderId };
  if (slot.sets < maxSets) return { kind: 'add_set', exerciseId: ex.id, toSets: slot.sets + 1 };
  return none;
}

/**
 * Stalled session (fitness-science, per exercise): same load as the previous session on all
 * work sets AND total work reps not higher than the previous session.
 */
export function isStalled(prev: ExerciseSession, cur: ExerciseSession): boolean {
  const p = workSets(prev);
  const c = workSets(cur);
  const pk = singleLoad(p);
  const ck = singleLoad(c);
  if (pk === null || ck === null || pk !== ck) return false;
  const sum = (a: LoggedSet[]): number => a.reduce((t, s) => t + s.reps, 0);
  return sum(c) <= sum(p);
}

/**
 * Deload suggestion (Bell 2023): (a) 6th, 12th, 18th... program week (user-local Monday
 * weeks) or (b) any exercise with 2 stalled sessions in a row.
 */
export function deloadDue(input: {
  programStart: string;
  weekStart: string;
  history: ExerciseSession[];
}): { due: boolean; reason: 'week6' | 'stalled' | null } {
  const weekIndex =
    Math.floor(daysBetween(weekStartMonday(input.programStart), input.weekStart) / 7) + 1;
  if (weekIndex >= 6 && weekIndex % 6 === 0) return { due: true, reason: 'week6' };

  const byEx = new Map<string, ExerciseSession[]>();
  for (const s of input.history) {
    const list = byEx.get(s.exerciseId);
    if (list) list.push(s);
    else byEx.set(s.exerciseId, [s]);
  }
  for (const list of byEx.values()) {
    const last3 = [...list].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0)).slice(-3);
    const [s1, s2, s3] = last3;
    if (s1 && s2 && s3 && isStalled(s1, s2) && isStalled(s2, s3)) {
      return { due: true, reason: 'stalled' };
    }
  }
  return { due: false, reason: null };
}

/** Deload week sets per exercise (Bell 2023): max(1, floor(sets x 0.6)); load unchanged. */
export function deloadSets(sets: number): number {
  return Math.max(1, Math.floor(sets * DELOAD_FACTOR));
}

/** Epley 1985: e1rm = kg x (1 + reps/30), only reps 1-10, rounded to 0.5 kg. */
export function epley1rm(kg: number, reps: number): number | null {
  if (reps < 1 || reps > 10) return null;
  return Math.round(kg * (1 + reps / 30) * 2) / 2;
}

/** Personal records (fitness-science): work sets only; bodyweight lifts track most reps. */
export function personalRecords(history: ExerciseSession[], ex: Exercise): PRs {
  const sets = history.flatMap(workSets);
  if (ex.kind === 'bodyweight') {
    const reps = sets.map((s) => s.reps);
    return { heaviestKg: null, bestE1rm: null, mostReps: reps.length ? Math.max(...reps) : null };
  }
  const heavy = sets.filter((s) => s.reps >= 1).map((s) => s.kg);
  const e1 = sets.map((s) => epley1rm(s.kg, s.reps)).filter((v): v is number => v !== null);
  return {
    heaviestKg: heavy.length ? Math.max(...heavy) : null,
    bestE1rm: e1.length ? Math.max(...e1) : null,
    mostReps: null,
  };
}

/**
 * True when any record is strictly greater. A null "before" value never counts, so the
 * first ever session is not a PR (avoids a burst on day one).
 */
export function isNewPr(before: PRs, after: PRs): boolean {
  const beat = (b: number | null, a: number | null): boolean => b !== null && a !== null && a > b;
  return (
    beat(before.heaviestKg, after.heaviestKg) ||
    beat(before.bestE1rm, after.bestE1rm) ||
    beat(before.mostReps, after.mostReps)
  );
}

/**
 * Conservative beginner start load (fitness-science); null = user types the stack kg.
 * Any barbell lift (incl. barbell curl, the only barbell isolation) starts at the empty bar.
 */
export function startLoadKg(ex: Exercise): number | null {
  if (ex.kind === 'bodyweight' || ex.equipment === 'bodyweight') return 0;
  if (ex.equipment === 'barbell') return 20;
  if (ex.equipment === 'dumbbell') return 5;
  return null;
}
