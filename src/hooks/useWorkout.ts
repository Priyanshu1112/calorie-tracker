import { useMutation, useQueries, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  deleteSet,
  lastSetsForExercise,
  listSetsForSession,
  saveSession,
  saveSet,
} from '../api/workouts';
import type { WorkoutSession, WorkoutSet, WorkoutSetInput } from '../api/workouts';
import { useToast } from '../components/Toast';
import type { Exercise } from '../lib/training';
import { startLoadKg } from '../lib/training';
import type { TrainingSuggestion } from '../api/trainingSuggestions';

const setsKey = (sessionId: string) => ['workoutSets', sessionId];
const SAVE_ERROR = "Couldn't save. Check internet and try again.";

/** kg shown with at most 1 decimal (coding-standards). */
export function formatKg(kg: number): string {
  return String(Math.round(kg * 10) / 10);
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** 'YYYY-MM-DD' -> '3 Dec' without Date parsing of the string. */
export function shortDate(date: string): string {
  const [, m, d] = date.split('-').map(Number);
  return `${d ?? ''} ${MONTHS[(m ?? 1) - 1] ?? ''}`.trim();
}

/** "60 kg × 12, 12, 11 (3 Dec)"; sets at a different load start a new group. */
export function lastTimeText(sets: readonly WorkoutSet[], date: string | null): string {
  if (sets.length === 0) return 'First time';
  const groups: { kg: number; reps: number[] }[] = [];
  for (const s of sets) {
    const g = groups[groups.length - 1];
    if (g && g.kg === s.kg) g.reps.push(s.reps);
    else groups.push({ kg: s.kg, reps: [s.reps] });
  }
  const text = groups
    .map((g) =>
      g.kg === 0 ? `${g.reps.join(', ')} reps` : `${formatKg(g.kg)} kg × ${g.reps.join(', ')}`,
    )
    .join('; ');
  return `Last time: ${text}${date ? ` (${shortDate(date)})` : ''}`;
}

/**
 * Starting kg for a new set row: accepted load_up this week > last session's work-set kg >
 * startLoadKg (null = the user types it; machines/cables). Bodyweight = 0.
 */
export function prefillKg(
  ex: Exercise,
  suggestions: readonly TrainingSuggestion[],
  lastSets: readonly WorkoutSet[],
): number | null {
  if (ex.kind === 'bodyweight' || ex.equipment === 'bodyweight') return 0;
  const accepted = suggestions.find(
    (s) => s.kind === 'load_up' && s.status === 'accepted' && s.exercise_id === ex.id,
  );
  if (accepted && accepted.to_kg !== null) return accepted.to_kg;
  const last = lastSets[lastSets.length - 1];
  if (last) return last.kg;
  return startLoadKg(ex);
}

export function useSessionSets(sessionId: string | undefined) {
  return useQuery({
    queryKey: setsKey(sessionId ?? ''),
    enabled: Boolean(sessionId),
    queryFn: async (): Promise<WorkoutSet[]> => {
      const res = await listSetsForSession(sessionId as string);
      if (res.error) throw res.error;
      return res.data;
    },
  });
}

/** Work sets of each exercise from its latest finished session before `beforeDate`. */
export function useLastSets(
  userId: string | undefined,
  exerciseIds: readonly string[],
  beforeDate: string | undefined,
) {
  const results = useQueries({
    queries: exerciseIds.map((id) => ({
      queryKey: ['lastSets', userId, id, beforeDate],
      enabled: Boolean(userId) && Boolean(beforeDate),
      queryFn: async (): Promise<WorkoutSet[]> => {
        const res = await lastSetsForExercise(userId as string, id, beforeDate as string);
        if (res.error) throw res.error;
        return res.data;
      },
    })),
  });
  const map = new Map<string, WorkoutSet[]>();
  exerciseIds.forEach((id, i) => map.set(id, results[i]?.data ?? []));
  return {
    map,
    isPending: results.some((r) => r.isPending),
    isError: results.some((r) => r.isError),
  };
}

/** Saves one set right away (client UUID, upsert by id) and keeps the session's set cache in step. */
export function useSaveSet(sessionId: string) {
  const qc = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationFn: async (row: WorkoutSetInput) => {
      const res = await saveSet(row);
      if (res.error) throw res.error;
      return res.data as WorkoutSet;
    },
    onSuccess: (data) =>
      qc.setQueryData<WorkoutSet[]>(setsKey(sessionId), (old) => [
        ...(old ?? []).filter((s) => s.id !== data.id),
        data,
      ]),
    onError: () => toast.show(SAVE_ERROR, 'error'),
  });
}

export function useDeleteSet(sessionId: string) {
  const qc = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationFn: async (id: string) => {
      const res = await deleteSet(id);
      if (res.error) throw res.error;
      return id;
    },
    onSuccess: (id) =>
      qc.setQueryData<WorkoutSet[]>(setsKey(sessionId), (old) =>
        (old ?? []).filter((s) => s.id !== id),
      ),
    onError: () => toast.show(SAVE_ERROR, 'error'),
  });
}

export function useFinishSession(userId: string | undefined) {
  const qc = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationFn: async (session: WorkoutSession) => {
      const res = await saveSession({
        ...session,
        finished_at: new Date().toISOString(),
      });
      if (res.error) throw res.error;
      return res.data as WorkoutSession;
    },
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['workoutSessions', userId] });
    },
    onError: () => toast.show(SAVE_ERROR, 'error'),
  });
}
