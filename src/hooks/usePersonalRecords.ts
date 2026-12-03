import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { listMeasurements } from '../api/measurements';
import type { Measurement } from '../api/measurements';
import { listAllSets } from '../api/workouts';
import type { WorkoutSession, WorkoutSet } from '../api/workouts';
import { personalRecords } from '../lib/training';
import type { Exercise, ExerciseSession, PRs } from '../lib/training';
import { useWorkoutSessions } from './useProgram';

export const allSetsKey = (userId: string | undefined) => ['workoutSetsAll', userId];

/** One ExerciseSession per finished session and exercise; warm-up flags are kept. */
export function buildHistory(
  sessions: readonly WorkoutSession[],
  sets: readonly WorkoutSet[],
): ExerciseSession[] {
  const finished = new Map(sessions.filter((s) => s.finished_at !== null).map((s) => [s.id, s]));
  const byKey = new Map<string, ExerciseSession>();
  for (const s of [...sets].sort((a, b) => a.set_index - b.set_index)) {
    const sess = finished.get(s.session_id);
    if (!sess) continue;
    const key = `${s.session_id}|${s.exercise_id}`;
    let entry = byKey.get(key);
    if (!entry) {
      entry = { date: sess.date, exerciseId: s.exercise_id, sets: [] };
      byKey.set(key, entry);
    }
    entry.sets.push({ kg: s.kg, reps: s.reps, warmup: s.warmup });
  }
  return [...byKey.values()].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
}

/** Finished-session history of every exercise, oldest first. */
export function useTrainingHistory(userId: string | undefined) {
  const sessions = useWorkoutSessions(userId);
  const sets = useQuery({
    queryKey: allSetsKey(userId),
    enabled: Boolean(userId),
    queryFn: async (): Promise<WorkoutSet[]> => {
      const res = await listAllSets(userId as string);
      if (res.error) throw res.error;
      return res.data;
    },
  });
  const history = useMemo(
    () => (sessions.data && sets.data ? buildHistory(sessions.data, sets.data) : []),
    [sessions.data, sets.data],
  );
  return {
    history,
    isPending: sessions.isPending || sets.isPending,
    isError: sessions.isError || sets.isError,
  };
}

/** Personal records of one exercise (T-53 personalRecords) from finished sessions. */
export function usePersonalRecords(userId: string | undefined, exercise: Exercise | undefined) {
  const { history, isPending, isError } = useTrainingHistory(userId);
  const records = useMemo<PRs | null>(() => {
    if (!exercise) return null;
    return personalRecords(
      history.filter((h) => h.exerciseId === exercise.id),
      exercise,
    );
  }, [history, exercise]);
  return { records, history, isPending, isError };
}

/** All measurement rows, oldest first (for "change since first entry"). */
export function useMeasurementHistory(today: string | null) {
  return useQuery({
    queryKey: ['measurements', 'history', today],
    enabled: today !== null,
    queryFn: async (): Promise<Measurement[]> => {
      const { data, error } = await listMeasurements('2000-01-01', today as string);
      if (error) throw error;
      return data as Measurement[];
    },
  });
}
