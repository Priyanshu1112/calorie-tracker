import { useEffect, useRef } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  listAcceptedChanges,
  listSuggestions,
  respondSuggestion,
  saveSuggestion,
} from '../api/trainingSuggestions';
import type { TrainingSuggestion } from '../api/trainingSuggestions';
import type { TrainingProgram } from '../api/programs';
import type { WorkoutSession } from '../api/workouts';
import { useToast } from '../components/Toast';
import { addDays, weekStartMonday } from '../lib/dates';
import { deloadDue } from '../lib/training';
import type { ExerciseSession, Suggestion, TemplateSlot } from '../lib/training';

const SAVE_ERROR = "Couldn't save. Check internet and try again.";
const DELOAD_HISTORY_DAYS = 56; // last 8 weeks
const UNIQUE_VIOLATION = '23505';

const weekKey = (userId: string | undefined, weekStart: string) => [
  'trainingSuggestions',
  userId,
  weekStart,
];
const acceptedKey = (userId: string | undefined, fromWeek: string) => [
  'trainingAccepted',
  userId,
  fromWeek,
];

/**
 * The template slot as it is now: follows accepted harder_variant suggestions (chain) and adds
 * one set per accepted add_set. Only accepted rows change anything; nothing is auto-applied.
 */
export function applyAccepted(
  slot: TemplateSlot,
  accepted: readonly TrainingSuggestion[],
): TemplateSlot {
  let id = slot.exerciseId;
  const chain = [id];
  for (let i = 0; i < 10; i++) {
    const next = accepted.find(
      (s) =>
        s.status === 'accepted' &&
        s.kind === 'harder_variant' &&
        s.exercise_id === id &&
        s.to_exercise_id !== null &&
        !chain.includes(s.to_exercise_id),
    );
    if (!next || next.to_exercise_id === null) break;
    id = next.to_exercise_id;
    chain.push(id);
  }
  const extra = accepted.filter(
    (s) =>
      s.status === 'accepted' &&
      s.kind === 'add_set' &&
      s.exercise_id !== null &&
      chain.includes(s.exercise_id),
  ).length;
  return { ...slot, exerciseId: id, sets: slot.sets + extra };
}

/** Accepted harder_variant / add_set rows since the program's first week. */
export function useAcceptedChanges(
  userId: string | undefined,
  program: TrainingProgram | null | undefined,
) {
  const fromWeek = program ? weekStartMonday(program.start_date) : '';
  return useQuery({
    queryKey: acceptedKey(userId, fromWeek),
    enabled: Boolean(userId) && Boolean(program),
    queryFn: async (): Promise<TrainingSuggestion[]> => {
      const res = await listAcceptedChanges(userId as string, fromWeek);
      if (res.error) throw res.error;
      return res.data as TrainingSuggestion[];
    },
  });
}

/** Insert pending rows that do not exist yet this week; a duplicate (unique index) is ignored. */
interface Wanted {
  kind: string;
  exerciseId: string | null;
  fromKg?: number;
  toKg?: number;
  toExerciseId?: string;
}

async function insertMissing(
  userId: string,
  weekStart: string,
  wanted: readonly Wanted[],
): Promise<void> {
  const existing = await listSuggestions(userId, weekStart);
  if (existing.error) throw existing.error;
  const have = new Set(
    (existing.data as TrainingSuggestion[]).map((s) => `${s.kind}|${s.exercise_id ?? ''}`),
  );
  for (const w of wanted) {
    if (have.has(`${w.kind}|${w.exerciseId ?? ''}`)) continue;
    const res = await saveSuggestion({
      id: crypto.randomUUID(),
      user_id: userId,
      kind: w.kind,
      exercise_id: w.exerciseId,
      from_kg: w.fromKg ?? null,
      to_kg: w.toKg ?? null,
      to_exercise_id: w.toExerciseId ?? null,
      week_start: weekStart,
      status: 'pending',
    });
    if (res.error && res.error.code !== UNIQUE_VIOLATION) throw res.error;
  }
}

/** Saves progression suggestions after a session is finished (status pending; user must Accept). */
export function useSaveProgression(userId: string | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: { weekStart: string; suggestions: Suggestion[] }) => {
      if (!userId) return;
      const wanted = input.suggestions.flatMap((s): Wanted[] => {
        if (s.kind === 'load_up')
          return [{ kind: s.kind, exerciseId: s.exerciseId, fromKg: s.fromKg, toKg: s.toKg }];
        if (s.kind === 'harder_variant')
          return [{ kind: s.kind, exerciseId: s.exerciseId, toExerciseId: s.toExerciseId }];
        if (s.kind === 'add_set') return [{ kind: s.kind, exerciseId: s.exerciseId }];
        return [];
      });
      await insertMissing(userId, input.weekStart, wanted);
    },
    onSuccess: (_d, v) => qc.invalidateQueries({ queryKey: weekKey(userId, v.weekStart) }),
  });
}

/** Accept / Not now. Only the user's tap changes a status. */
export function useRespondSuggestion(userId: string | undefined, weekStart: string) {
  const qc = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationFn: async (input: { id: string; status: 'accepted' | 'dismissed' }) => {
      const res = await respondSuggestion(input.id, input.status);
      if (res.error) throw res.error;
      return res.data as TrainingSuggestion;
    },
    onSuccess: async (_d, v) => {
      await qc.invalidateQueries({ queryKey: weekKey(userId, weekStart) });
      await qc.invalidateQueries({ queryKey: ['trainingAccepted', userId] });
      toast.show(
        v.status === 'accepted'
          ? 'Accepted. We will use it from your next workout.'
          : 'Okay, not now.',
        'success',
      );
    },
    onError: () => toast.show(SAVE_ERROR, 'error'),
  });
}

/**
 * On Training home: when a deload is due (fitness-science: 6th/12th... week or 2 stalled
 * sessions in a row) and none exists this week, add one pending deload suggestion.
 */
export function useDeloadSuggestion(input: {
  userId: string | undefined;
  program: TrainingProgram | null | undefined;
  sessions: readonly WorkoutSession[] | undefined;
  history: readonly ExerciseSession[];
  weekStart: string | null;
  suggestions: readonly TrainingSuggestion[] | undefined;
  ready: boolean;
}): void {
  const { userId, program, history, weekStart, suggestions, ready } = input;
  const qc = useQueryClient();
  const done = useRef<string | null>(null);
  useEffect(() => {
    if (!ready || !userId || !program || !weekStart || !suggestions) return;
    const key = `${program.id}|${weekStart}`;
    if (done.current === key) return;
    if (suggestions.some((s) => s.kind === 'deload')) {
      done.current = key;
      return;
    }
    const from = addDays(weekStart, -DELOAD_HISTORY_DAYS);
    const recent = history.filter((h) => h.date >= from);
    const due = deloadDue({ programStart: program.start_date, weekStart, history: recent });
    done.current = key;
    if (!due.due) return;
    void insertMissing(userId, weekStart, [{ kind: 'deload', exerciseId: null }])
      .then(() => qc.invalidateQueries({ queryKey: weekKey(userId, weekStart) }))
      .catch(() => {
        done.current = null;
      });
  }, [ready, userId, program, weekStart, suggestions, history, qc]);
}
