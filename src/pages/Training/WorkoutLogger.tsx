import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { Disclaimer } from '../../components/Disclaimer';
import { useActiveProgram, useWeekSuggestions, useWorkoutSessions } from '../../hooks/useProgram';
import { useExercises } from '../../hooks/useExercises';
import { useProfile } from '../../hooks/useProfile';
import { useSession } from '../../hooks/useSession';
import { useFinishSession, useLastSets, useSessionSets } from '../../hooks/useWorkout';
import { weekStartMonday } from '../../lib/dates';
import { TEMPLATES } from '../../lib/training';
import type { Exercise, TemplateId } from '../../lib/training';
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
  const ids = day ? day.slots.map((s) => s.exerciseId) : [];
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

  if (workout.finished_at !== null) {
    const rows = day.slots.map((slot) => {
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
      {day.slots.map((slot) => {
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
            onRest={(seconds) => setRest({ key: Date.now(), seconds })}
            onInfo={setInfo}
          />
        );
      })}
      <Button onClick={() => finish.mutate(workout)} loading={finish.isPending} needsInternet>
        Finish workout
      </Button>
      <Disclaimer />
      <ExerciseInfo exercise={info} onClose={() => setInfo(null)} />
      {rest && <RestTimer key={rest.key} seconds={rest.seconds} onSkip={() => setRest(null)} />}
    </main>
  );
}
