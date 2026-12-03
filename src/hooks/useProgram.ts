import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { endProgram, getActiveProgram, startProgram } from '../api/programs';
import type { TemplateId, TrainingProgram } from '../api/programs';
import { listSuggestions } from '../api/trainingSuggestions';
import type { TrainingSuggestion } from '../api/trainingSuggestions';
import { listAllSessions, saveSession } from '../api/workouts';
import type { WorkoutSession } from '../api/workouts';
import { useToast } from '../components/Toast';
import { daysBetween, weekStartMonday } from '../lib/dates';
import type { Template } from '../lib/training';

const programKey = (userId: string | undefined) => ['program', userId];
const sessionsKey = (userId: string | undefined) => ['workoutSessions', userId];
const suggestionsKey = (userId: string | undefined, weekStart: string) => [
  'trainingSuggestions',
  userId,
  weekStart,
];

/** Program week number, same formula as deloadDue (user-local Monday weeks, week 1 = start week). */
export function programWeek(startDate: string, today: string): number {
  return Math.floor(daysBetween(weekStartMonday(startDate), weekStartMonday(today)) / 7) + 1;
}

/** The day after the last finished session's day, in template order (wraps); first day if none. */
export function nextDayIndex(template: Template, finished: WorkoutSession[]): number {
  const last = [...finished]
    .sort((a, b) => {
      const x = a.finished_at ?? '';
      const y = b.finished_at ?? '';
      return x < y ? -1 : x > y ? 1 : 0;
    })
    .pop();
  if (!last) return 0;
  const i = template.days.findIndex((d) => d.key === last.day_key);
  return i < 0 ? 0 : (i + 1) % template.days.length;
}

export function useActiveProgram(userId: string | undefined) {
  return useQuery({
    queryKey: programKey(userId),
    enabled: Boolean(userId),
    queryFn: async (): Promise<TrainingProgram | null> => {
      const res = await getActiveProgram(userId as string);
      if (res.error) throw res.error;
      return res.data as TrainingProgram | null;
    },
  });
}

export function useStartProgram(userId: string | undefined) {
  const qc = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationFn: async (input: { templateId: TemplateId; startDate: string }) => {
      const res = await startProgram(input.templateId, input.startDate);
      if (res.error) throw res.error;
      return res.data as TrainingProgram;
    },
    onSuccess: (data) => qc.setQueryData(programKey(userId), data),
    onError: () => toast.show("Couldn't save. Check internet and try again.", 'error'),
  });
}

export function useEndProgram(userId: string | undefined) {
  const qc = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationFn: async (id: string) => {
      const res = await endProgram(id);
      if (res.error) throw res.error;
    },
    onSuccess: () => qc.setQueryData(programKey(userId), null),
    onError: () => toast.show("Couldn't save. Check internet and try again.", 'error'),
  });
}

/** All of the user's workout sessions, oldest first. */
export function useWorkoutSessions(userId: string | undefined) {
  return useQuery({
    queryKey: sessionsKey(userId),
    enabled: Boolean(userId),
    queryFn: async (): Promise<WorkoutSession[]> => {
      const res = await listAllSessions(userId as string);
      if (res.error) throw res.error;
      return res.data;
    },
  });
}

export function useStartSession(userId: string | undefined) {
  const qc = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationFn: async (input: {
      programId: string;
      date: string;
      dayKey: string;
      deload: boolean;
    }) => {
      const res = await saveSession({
        id: crypto.randomUUID(),
        program_id: input.programId,
        date: input.date,
        day_key: input.dayKey,
        deload: input.deload,
      });
      if (res.error) throw res.error;
      return res.data as WorkoutSession;
    },
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: sessionsKey(userId) });
    },
    onError: () => toast.show("Couldn't save. Check internet and try again.", 'error'),
  });
}

/** This week's training suggestions (the user's accepted ones change the logger prefill). */
export function useWeekSuggestions(userId: string | undefined, weekStart: string | null) {
  return useQuery({
    queryKey: suggestionsKey(userId, weekStart ?? ''),
    enabled: Boolean(userId) && weekStart !== null,
    queryFn: async (): Promise<TrainingSuggestion[]> => {
      const res = await listSuggestions(userId as string, weekStart as string);
      if (res.error) throw res.error;
      return res.data as TrainingSuggestion[];
    },
  });
}

export function hasAcceptedDeload(suggestions: TrainingSuggestion[] | undefined): boolean {
  return (suggestions ?? []).some((s) => s.kind === 'deload' && s.status === 'accepted');
}
