import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Card } from '../../components/Card';
import { Disclaimer } from '../../components/Disclaimer';
import type { Measurement } from '../../api/measurements';
import { useExercises } from '../../hooks/useExercises';
import { useMeasurementHistory, useTrainingHistory } from '../../hooks/usePersonalRecords';
import { useProfile } from '../../hooks/useProfile';
import { useSession } from '../../hooks/useSession';
import { formatKg, shortDate } from '../../hooks/useWorkout';
import { localToday } from '../../lib/dates';
import { prDates } from '../../lib/prEvents';
import { personalRecords } from '../../lib/training';
import { SafetyCopy } from './TrainingHome';

type Field = 'waist_cm' | 'chest_cm' | 'arm_cm' | 'shoulder_cm';
const FIELDS: { key: Field; label: string }[] = [
  { key: 'waist_cm', label: 'Waist' },
  { key: 'chest_cm', label: 'Chest' },
  { key: 'arm_cm', label: 'Arm' },
  { key: 'shoulder_cm', label: 'Shoulder' },
];

/** Latest value of a field and the change since its first entry (1 decimal); null if never logged. */
export function measurementChange(
  rows: readonly Measurement[],
  key: Field,
): { latest: number; change: number | null } | null {
  const vals = rows.filter((r) => r[key] !== null).map((r) => r[key] as number);
  const first = vals[0];
  const latest = vals[vals.length - 1];
  if (first === undefined || latest === undefined) return null;
  return {
    latest,
    change: vals.length > 1 ? Math.round((latest - first) * 10) / 10 : null,
  };
}

function changeText(change: number | null): string {
  if (change === null) return 'first entry';
  if (change === 0) return 'no change since first entry';
  return `${change > 0 ? '+' : '−'}${Math.abs(change).toFixed(1)} cm since first entry`;
}

export default function Progress() {
  const { session } = useSession();
  const userId = session?.user.id;
  const { data: profile } = useProfile(userId);
  const exercises = useExercises();
  const { history, isPending, isError } = useTrainingHistory(userId);
  const today = useMemo(() => (profile ? localToday(profile.timezone) : null), [profile]);
  const measurements = useMeasurementHistory(today);

  const rows = useMemo(() => {
    if (!exercises.data) return [];
    const ids = [...new Set(history.map((h) => h.exerciseId))];
    return ids
      .map((id) => {
        const ex = exercises.data.get(id);
        if (!ex) return null;
        const mine = history.filter((h) => h.exerciseId === id);
        const bodyweight = ex.kind === 'bodyweight';
        return {
          ex,
          bodyweight,
          pr: personalRecords(mine, ex),
          dates: prDates(mine, bodyweight),
        };
      })
      .filter((r): r is NonNullable<typeof r> => r !== null)
      .sort((a, b) => a.ex.name.localeCompare(b.ex.name));
  }, [history, exercises.data]);

  if (isPending || exercises.isPending || !profile) return <p className="p-4">Loading…</p>;
  if (isError || exercises.isError)
    return <p className="p-4">Couldn't load. Check internet and refresh.</p>;

  return (
    <main className="mx-auto flex max-w-xl flex-col gap-4 px-4 pb-24 pt-2">
      <SafetyCopy />
      <h1 className="text-[28px] font-semibold">Progress</h1>
      <Link to="/training" className="flex min-h-[44px] items-center underline">
        Back to Training
      </Link>

      <section aria-label="Personal records" className="flex flex-col gap-3">
        <h2 className="text-xl font-semibold">Personal records</h2>
        {rows.length === 0 ? (
          <Card>
            <p>Finish a workout to see your records here.</p>
          </Card>
        ) : (
          <>
            <ul className="flex flex-col gap-3">
              {rows.map((r) => (
                <li key={r.ex.id}>
                  <Card className="flex flex-col gap-1" role="group" aria-label={r.ex.name}>
                    <h3 className="text-lg font-semibold">{r.ex.name}</h3>
                    {r.bodyweight ? (
                      <p>
                        Most reps: {r.pr.mostReps ?? 0}
                        {r.dates.mostReps && (
                          <span className="text-sm text-muted dark:text-muted-dark">
                            {' '}
                            ({shortDate(r.dates.mostReps)})
                          </span>
                        )}
                      </p>
                    ) : (
                      <>
                        <p>
                          Heaviest:{' '}
                          {r.pr.heaviestKg !== null ? `${formatKg(r.pr.heaviestKg)} kg` : '—'}
                          {r.dates.heaviestKg && (
                            <span className="text-sm text-muted dark:text-muted-dark">
                              {' '}
                              ({shortDate(r.dates.heaviestKg)})
                            </span>
                          )}
                        </p>
                        <p>
                          Best estimated 1-rep max:{' '}
                          {r.pr.bestE1rm !== null ? `${formatKg(r.pr.bestE1rm)} kg` : '—'}
                          {r.dates.bestE1rm && (
                            <span className="text-sm text-muted dark:text-muted-dark">
                              {' '}
                              ({shortDate(r.dates.bestE1rm)})
                            </span>
                          )}
                        </p>
                      </>
                    )}
                  </Card>
                </li>
              ))}
            </ul>
            <p className="text-sm text-muted dark:text-muted-dark">
              Estimated 1-rep max, Epley formula, a guess not a test.
            </p>
          </>
        )}
      </section>

      <section aria-label="Measurements" className="flex flex-col gap-3">
        <h2 className="text-xl font-semibold">Measurements</h2>
        <Card className="flex flex-col gap-2">
          {measurements.isPending ? (
            <p>Loading…</p>
          ) : measurements.isError ? (
            <p>Couldn't load. Check internet and refresh.</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {FIELDS.map((f) => {
                const m = measurementChange(measurements.data, f.key);
                return (
                  <li key={f.key}>
                    {f.label}:{' '}
                    {m ? (
                      <>
                        <span className="font-semibold">{m.latest.toFixed(1)} cm</span>{' '}
                        <span className="text-sm text-muted dark:text-muted-dark">
                          ({changeText(m.change)})
                        </span>
                      </>
                    ) : (
                      <span className="text-muted dark:text-muted-dark">not logged yet</span>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
        <Link
          to="/weight"
          className="flex min-h-[44px] items-center justify-center rounded-card border border-muted/40 bg-surface px-4 font-semibold text-text dark:bg-surface-dark dark:text-text-dark"
        >
          Add measurements
        </Link>
      </section>
      <Disclaimer />
    </main>
  );
}
