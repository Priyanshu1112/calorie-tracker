import { useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { Disclaimer } from '../../components/Disclaimer';
import { useActiveProgram, useWeekSuggestions, useWorkoutSessions } from '../../hooks/useProgram';
import { useExercises } from '../../hooks/useExercises';
import { useProfile } from '../../hooks/useProfile';
import { useSession } from '../../hooks/useSession';
import { useTrainingHistory } from '../../hooks/usePersonalRecords';
import {
  applyAccepted,
  useAcceptedChanges,
  useSaveProgression,
} from '../../hooks/useTrainingSuggestions';
import { useFinishSession, useLastSets, useSessionSets } from '../../hooks/useWorkout';
import { localToday, weekStartMonday } from '../../lib/dates';
import { progressionSuggestion, TEMPLATES } from '../../lib/training';
import type { Exercise, Suggestion, TemplateId } from '../../lib/training';
import { ExerciseCard } from './ExerciseCard';
import { ExerciseInfo } from './ExerciseInfo';
import { RestTimer } from './RestTimer';
import { SafetyCopy, STOP_RULE } from './TrainingHome';

export default function WorkoutLogger() {
  const { sessionId = '' } = useParams();
  const { session: auth } = useSession();
  const userId = auth?.user.id;
  const { data: profile } = useProfile(userId);
  const program = useActiveProgram(userId);
  const sessions = useWorkoutSessions(userId);
  const exercises = useExercises();
  const sets = useSessionSets(sessionId);
  const finish = useFinishSession(userId);
  const [rest, setRest] = useState<{ key: number; seconds: number } | null>(null);
  const [info, setInfo] = useState<Exercise | null>(null);

  const workout = sessions.data?.find((s) => s.id === sessionId) ?? null;
  const template =
    program.data && workout && program.data.id === workout.program_id
      ? TEMPLATES[program.data.template_id as TemplateId]
      : null;
  const day = template?.days.find((d) => d.key === workout?.day_key) ?? null;
  const weekStart = useMemo(() => (workout ? weekStartMonday(workout.date) : null), [workout]);
  const suggestions = useWeekSuggestions(userId, weekStart);
  const accepted = useAcceptedChanges(userId, program.data);
  const trainingHistory = useTrainingHistory(userId);
  const saveProgression = useSaveProgression(userId);
  const qc = useQueryClient();
  // Accepted harder_variant / add_set suggestions change the slot; nothing else does.
  const slots = day ? day.slots.map((s) => applyAccepted(s, accepted.data ?? [])) : [];
  const ids = slots.map((s) => s.exerciseId);
  const last = useLastSets(userId, ids, workout?.date);
  const sessionDates = useMemo(
    () => new Map((sessions.data ?? []).map((s) => [s.id, s.date])),
    [sessions.data],
  );

  const loading =
    sessions.isPending ||
    program.isPending ||
    exercises.isPending ||
    sets.isPending ||
    suggestions.isPending ||
    accepted.isPending ||
    trainingHistory.isPending ||
    last.isPending ||
    !profile;
  if (loading) return <p className="p-4">Loading…</p>;
  if (sessions.isError || program.isError || exercises.isError || sets.isError || last.isError)
    return <p className="p-4">Couldn't load. Check internet and refresh.</p>;
  if (!workout || !template || !day) {
    return (
      <main className="mx-auto flex max-w-xl flex-col gap-4 px-4 pt-2">
        <SafetyCopy />
        <p>We couldn't find this workout in your current plan.</p>
        <Link to="/training" className="flex min-h-[44px] items-center underline">
          Back to Training
        </Link>
      </main>
    );
  }

  const allSets = sets.data;
  const deload = workout.deload;

  // After finishing, suggest the next step per exercise (T-53 progressionSuggestion). Pending only.
  function finishWorkout() {
    if (!workout || !profile) return;
    finish.mutate(workout, {
      onSuccess: () => {
        void qc.invalidateQueries({ queryKey: ['workoutSetsAll', userId] });
        if (workout.deload) return;
        const found: Suggestion[] = [];
        for (const slot of slots) {
          const ex = exercises.data?.get(slot.exerciseId);
          const mine = allSets.filter((s) => s.exercise_id === slot.exerciseId);
          if (!ex || mine.length === 0) continue;
          const sug = progressionSuggestion(
            {
              date: workout.date,
              exerciseId: ex.id,
              sets: mine.map((s) => ({ kg: s.kg, reps: s.reps, warmup: s.warmup })),
            },
            slot,
            ex,
          );
          if (sug.kind !== 'none') found.push(sug);
        }
        if (found.length > 0)
          saveProgression.mutate({
            weekStart: weekStartMonday(localToday(profile.timezone)),
            suggestions: found,
          });
      },
    });
  }

  if (workout.finished_at !== null) {
    const rows = slots.map((slot) => {
      const mine = allSets.filter((s) => s.exercise_id === slot.exerciseId);
      return {
        id: slot.exerciseId,
        name: exercises.data.get(slot.exerciseId)?.name ?? slot.exerciseId,
        sets: mine.length,
        reps: mine.reduce((sum, s) => sum + s.reps, 0),
      };
    });
    return (
      <main className="mx-auto flex max-w-xl flex-col gap-4 px-4 pb-24 pt-2">
        <SafetyCopy />
        <h1 className="text-[28px] font-semibold">Workout done</h1>
        <Card className="flex flex-col gap-2">
          <p className="text-xl font-semibold">{allSets.length} sets done</p>
          <ul className="flex flex-col gap-1">
            {rows.map((r) => (
              <li key={r.id}>
                {r.name}: {r.sets} sets, {r.reps} reps
              </li>
            ))}
          </ul>
        </Card>
        <Link
          to="/training"
          className="flex min-h-[44px] items-center justify-center rounded-card bg-primary px-4 font-semibold text-[#0B0F14]"
        >
          Back to Training
        </Link>
        <Disclaimer />
      </main>
    );
  }

  return (
    <main className={`mx-auto flex max-w-xl flex-col gap-4 px-4 pt-2 ${rest ? 'pb-48' : 'pb-24'}`}>
      <SafetyCopy />
      <h1 className="text-[28px] font-semibold">{day.name}</h1>
      <p className="text-sm text-muted dark:text-muted-dark">
        {deload ? 'Deload week. ' : ''}
        {STOP_RULE}
      </p>
      {slots.map((slot) => {
        const ex = exercises.data.get(slot.exerciseId);
        if (!ex) return null;
        const lastSets = last.map.get(slot.exerciseId) ?? [];
        const lastDate = lastSets[0] ? (sessionDates.get(lastSets[0].session_id) ?? null) : null;
        return (
          <ExerciseCard
            key={slot.exerciseId}
            sessionId={workout.id}
            slot={slot}
            exercise={ex}
            deload={deload}
            savedSets={allSets.filter((s) => s.exercise_id === slot.exerciseId)}
            lastSets={lastSets}
            lastDate={lastDate}
            suggestions={suggestions.data ?? []}
            history={trainingHistory.history.filter((h) => h.exerciseId === slot.exerciseId)}
            date={workout.date}
            onRest={(seconds) => setRest({ key: Date.now(), seconds })}
            onInfo={setInfo}
          />
        );
      })}
      <Button onClick={finishWorkout} loading={finish.isPending} needsInternet>
        Finish workout
      </Button>
      <Disclaimer />
      <ExerciseInfo exercise={info} onClose={() => setInfo(null)} />
      {rest && <RestTimer key={rest.key} seconds={rest.seconds} onSkip={() => setRest(null)} />}
    </main>
  );
}
