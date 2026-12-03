import { useMemo, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { BottomSheet } from '../../components/BottomSheet';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { Disclaimer } from '../../components/Disclaimer';
import {
  hasAcceptedDeload,
  nextDayIndex,
  programWeek,
  useActiveProgram,
  useEndProgram,
  useStartSession,
  useWeekSuggestions,
  useWorkoutSessions,
} from '../../hooks/useProgram';
import { useExercises } from '../../hooks/useExercises';
import { useTrainingHistory } from '../../hooks/usePersonalRecords';
import { useProfile } from '../../hooks/useProfile';
import { useSession } from '../../hooks/useSession';
import {
  applyAccepted,
  useAcceptedChanges,
  useDeloadSuggestion,
  useRespondSuggestion,
} from '../../hooks/useTrainingSuggestions';
import { localToday, weekStartMonday } from '../../lib/dates';
import { TEMPLATES } from '../../lib/training';
import type { TemplateId } from '../../lib/training';
import { SUGGESTIONS_HEADER, SuggestionCard } from './SuggestionCard';

export const SAFETY_LINE = 'Stop if you feel pain or dizziness.';
export const START_LIGHT = 'Start light. Use the first two weeks to learn the movement.';
export const STOP_RULE = 'Stop each set when you could do 1–3 more good reps.';

/** Always visible at the top of every workout screen; not dismissible. */
export function SafetyCopy() {
  return (
    <div className="sticky top-0 z-20 -mx-4 bg-bg px-4 py-2 dark:bg-bg-dark">
      <p role="note" className="rounded-card border border-warn bg-warn/10 p-3 font-semibold">
        {SAFETY_LINE}
      </p>
    </div>
  );
}

const introKey = (programId: string) => `pc_training_intro_${programId}`;

function introSeen(programId: string): boolean {
  try {
    return localStorage.getItem(introKey(programId)) === '1';
  } catch {
    return false;
  }
}

export default function TrainingHome() {
  const navigate = useNavigate();
  const { session } = useSession();
  const userId = session?.user.id;
  const { data: profile } = useProfile(userId);
  const program = useActiveProgram(userId);
  const sessions = useWorkoutSessions(userId);
  const [confirming, setConfirming] = useState(false);
  const [seen, setSeen] = useState<string | null>(null);

  const today = useMemo(() => (profile ? localToday(profile.timezone) : null), [profile]);
  const weekStart = today ? weekStartMonday(today) : null;
  const suggestions = useWeekSuggestions(userId, weekStart);
  const startSession = useStartSession(userId);
  const endProgram = useEndProgram(userId);
  const exercises = useExercises();
  const accepted = useAcceptedChanges(userId, program.data);
  const respond = useRespondSuggestion(userId, weekStart ?? '');
  const history = useTrainingHistory(userId);
  useDeloadSuggestion({
    userId,
    program: program.data,
    sessions: sessions.data,
    history: history.history,
    weekStart,
    suggestions: suggestions.data,
    ready: !history.isPending && !history.isError && !suggestions.isPending && !suggestions.isError,
  });

  if (program.isPending || sessions.isPending || !profile || !today)
    return <p className="p-4">Loading…</p>;
  if (program.isError || sessions.isError)
    return <p className="p-4">Couldn't load. Check internet and refresh.</p>;
  const active = program.data;
  if (!active) return <Navigate to="/training/pick" replace />;

  const template = TEMPLATES[active.template_id as TemplateId];
  const mine = sessions.data.filter((s) => s.program_id === active.id);
  const inProgress = [...mine].reverse().find((s) => s.finished_at === null) ?? null;
  const nextIndex = nextDayIndex(
    template,
    mine.filter((s) => s.finished_at !== null),
  );
  const nextDay = template.days[nextIndex] ?? template.days[0];
  const week = programWeek(active.start_date, today);
  const pending = (suggestions.data ?? []).filter((x) => x.status === 'pending');
  const showIntro = seen !== active.id && !introSeen(active.id);

  function dismissIntro() {
    try {
      localStorage.setItem(introKey(active?.id ?? ''), '1');
    } catch {
      // storage unavailable: hide for this visit only
    }
    setSeen(active?.id ?? null);
  }

  async function start() {
    if (!nextDay || !weekStart) return;
    const row = await startSession
      .mutateAsync({
        programId: active?.id ?? '',
        date: today ?? '',
        dayKey: nextDay.key,
        deload: hasAcceptedDeload(suggestions.data),
      })
      .catch(() => null);
    if (row) navigate(`/training/workout/${row.id}`);
  }

  async function change() {
    await endProgram.mutateAsync(active?.id ?? '').catch(() => null);
    setConfirming(false);
    navigate('/training/pick');
  }

  return (
    <main className="mx-auto flex max-w-xl flex-col gap-4 px-4 pb-24 pt-2">
      <SafetyCopy />
      <h1 className="text-[28px] font-semibold">Training</h1>
      {showIntro && (
        <Card className="flex flex-col gap-2">
          <p>{START_LIGHT}</p>
          <p>{STOP_RULE}</p>
          <Button variant="secondary" onClick={dismissIntro}>
            Got it
          </Button>
        </Card>
      )}
      {pending.length > 0 && (
        <section aria-label="Suggestions" className="flex flex-col gap-3">
          <h2 className="text-xl font-semibold">{SUGGESTIONS_HEADER}</h2>
          {pending.map((sg) => {
            const slot = template.days
              .flatMap((d) => d.slots)
              .find((sl) => sl.exerciseId === sg.exercise_id);
            const current = slot ? applyAccepted(slot, accepted.data ?? []) : null;
            return (
              <SuggestionCard
                key={sg.id}
                suggestion={sg}
                exerciseName={
                  exercises.data?.get(sg.exercise_id ?? '')?.name ?? sg.exercise_id ?? ''
                }
                toName={exercises.data?.get(sg.to_exercise_id ?? '')?.name}
                repMax={slot?.repMax}
                toSets={current ? current.sets + 1 : undefined}
                deloadReason={week % 6 === 0 ? 'week6' : 'stalled'}
                busy={respond.isPending && respond.variables?.id === sg.id}
                onAccept={() => respond.mutate({ id: sg.id, status: 'accepted' })}
                onDismiss={() => respond.mutate({ id: sg.id, status: 'dismissed' })}
              />
            );
          })}
        </section>
      )}
      <Card className="flex flex-col gap-1">
        <h2 className="text-xl font-semibold">{template.name}</h2>
        <p className="text-sm text-muted dark:text-muted-dark">Week {week}</p>
        <ol className="mt-2 flex flex-col gap-1">
          {template.days.map((d, i) => (
            <li key={d.key} className={i === nextIndex ? 'font-semibold underline' : ''}>
              {d.name}
              {i === nextIndex ? ' (next)' : ''}
            </li>
          ))}
        </ol>
      </Card>
      {inProgress ? (
        <Link
          to={`/training/workout/${inProgress.id}`}
          className="flex min-h-[44px] items-center justify-center rounded-card bg-primary px-4 font-semibold text-[#0B0F14]"
        >
          Continue {template.days.find((d) => d.key === inProgress.day_key)?.name ?? 'workout'}
        </Link>
      ) : (
        nextDay && (
          <Button onClick={() => void start()} loading={startSession.isPending} needsInternet>
            Start {nextDay.name}
          </Button>
        )
      )}
      <Link
        to="/training/progress"
        className="flex min-h-[44px] items-center justify-center rounded-card border border-muted/40 bg-surface px-4 font-semibold text-text dark:bg-surface-dark dark:text-text-dark"
      >
        Progress
      </Link>
      <Button variant="secondary" onClick={() => setConfirming(true)}>
        Change template
      </Button>
      <Disclaimer />
      <BottomSheet open={confirming} onClose={() => setConfirming(false)} title="Change template">
        <div className="flex flex-col gap-3">
          <p>This ends your current plan. Your logged workouts stay saved.</p>
          <Button onClick={() => void change()} loading={endProgram.isPending} needsInternet>
            Yes, change template
          </Button>
          <Button variant="secondary" onClick={() => setConfirming(false)}>
            Cancel
          </Button>
        </div>
      </BottomSheet>
    </main>
  );
}
