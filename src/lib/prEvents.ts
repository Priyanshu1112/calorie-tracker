// Tiny typed event bus for personal records (no dependency). T-56 (Anime mode) subscribes.
import { epley1rm, workSets } from './training';
import type { ExerciseSession, PRs } from './training';

export type PrKind = 'weight' | 'e1rm' | 'reps';
export interface PrEvent {
  exerciseId: string;
  kind: PrKind;
}

type Listener = (e: PrEvent) => void;
const listeners = new Set<Listener>();

/** Subscribe to new personal records; returns the unsubscribe function. */
export function onPr(cb: Listener): () => void {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

export function emitPr(e: PrEvent): void {
  for (const cb of [...listeners]) cb(e);
}

/** Which record was beaten (heaviest first). Call only after isNewPr(before, after) is true. */
export function prKind(before: PRs, after: PRs): PrKind {
  const beat = (b: number | null, a: number | null): boolean => b !== null && a !== null && a > b;
  if (beat(before.heaviestKg, after.heaviestKg)) return 'weight';
  if (beat(before.bestE1rm, after.bestE1rm)) return 'e1rm';
  return 'reps';
}

export interface PrDates {
  heaviestKg: string | null;
  bestE1rm: string | null;
  mostReps: string | null;
}

/** Date (user-local) a record value was first reached. Uses the same rules as personalRecords. */
export function prDates(history: readonly ExerciseSession[], bodyweight: boolean): PrDates {
  const out: PrDates = { heaviestKg: null, bestE1rm: null, mostReps: null };
  const sorted = [...history].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  let heavy = -1;
  let e1 = -1;
  let reps = -1;
  for (const s of sorted) {
    for (const set of workSets(s)) {
      if (bodyweight) {
        if (set.reps > reps) {
          reps = set.reps;
          out.mostReps = s.date;
        }
        continue;
      }
      if (set.reps >= 1 && set.kg > heavy) {
        heavy = set.kg;
        out.heaviestKg = s.date;
      }
      const v = epley1rm(set.kg, set.reps);
      if (v !== null && v > e1) {
        e1 = v;
        out.bestE1rm = s.date;
      }
    }
  }
  return out;
}
