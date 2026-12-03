import { useMemo } from 'react';
import { Card } from '../../components/Card';
import { Disclaimer } from '../../components/Disclaimer';
import { useToast } from '../../components/Toast';
import { useCheckIn, useRespondAdjustment } from '../../hooks/useCheckIn';
import { useProfile } from '../../hooks/useProfile';
import { useSession } from '../../hooks/useSession';
import { useTarget } from '../../hooks/useTarget';
import { useWeights } from '../../hooks/useWeights';
import { addDays, localToday, weekStartMonday } from '../../lib/dates';
import { AdjustmentCard } from './AdjustmentCard';
import { WeekSummary } from './WeekSummary';

const SAVE_ERROR = "Couldn't save. Check internet and try again.";

function num(v: unknown): number | null {
  return typeof v === 'number' && Number.isFinite(v) ? v : null;
}

export default function CheckIn() {
  const { session } = useSession();
  const { data: profile } = useProfile(session?.user.id);
  if (!profile) return null;
  return <CheckInBody timezone={profile.timezone} flagged={profile.safety_flags.length > 0} />;
}

function CheckInBody({ timezone, flagged }: { timezone: string; flagged: boolean }) {
  const toast = useToast();
  const today = useMemo(() => localToday(timezone), [timezone]);
  const weekStart = useMemo(() => weekStartMonday(today), [today]);
  const checkIn = useCheckIn(weekStart);
  const weights = useWeights(today);
  const target = useTarget(today);
  const respond = useRespondAdjustment();

  // Same rule as Today: while the target is unknown, or hidden, or the profile is flagged, no kcal.
  const t = target.data;
  const hideKcal = flagged || t === undefined || t?.hidden === true;

  const adj = checkIn.data;
  const inputs =
    adj && typeof adj.inputs === 'object' && adj.inputs !== null && !Array.isArray(adj.inputs)
      ? adj.inputs
      : {};
  // The check-in looks at the 7 days before this week's Monday.
  const from = addDays(weekStart, -7);
  const weighInCount = (weights.data ?? []).filter(
    (w) => w.date >= from && w.date < weekStart,
  ).length;

  const answer = (accept: boolean) => {
    if (!adj) return;
    respond.mutate(
      { id: adj.id, accept },
      {
        onSuccess: () =>
          toast.show(
            accept
              ? 'Target updated. Today shows your new target.'
              : 'Dismissed. Your target stays the same.',
            'success',
          ),
        onError: () => toast.show(SAVE_ERROR, 'error'),
      },
    );
  };

  return (
    <main className="mx-auto flex max-w-xl flex-col gap-4 px-4 pt-4">
      <h1 className="text-[28px] font-semibold">Check-in</h1>

      {checkIn.isPending && <p>Loading…</p>}
      {checkIn.isError && (
        <Card>
          <p className="text-danger">
            Couldn't load your check-in. Check internet and try again. You need a target first
            (finish onboarding).
          </p>
        </Card>
      )}

      {adj && adj.reason === 'SAFETY' && (
        <Card>
          <p>
            Weekly calorie suggestions are turned off for your profile. Your target stays the same.
          </p>
        </Card>
      )}

      {adj && adj.reason !== 'SAFETY' && (
        <>
          <WeekSummary
            trendKg={num(inputs['weeklyChange'])}
            avgIntake={hideKcal ? null : num(inputs['avgIntake'])}
            completeDays={num(inputs['completeDays']) ?? 0}
            weighIns={weighInCount}
          />
          <AdjustmentCard
            adjustment={{
              reason: adj.reason,
              oldKcal: adj.old_kcal,
              newKcal: adj.new_kcal,
              status: adj.status,
            }}
            hideKcal={hideKcal}
            busy={respond.isPending}
            onAccept={() => answer(true)}
            onDismiss={() => answer(false)}
          />
        </>
      )}

      <footer className="pb-4 text-center">
        <Disclaimer />
      </footer>
    </main>
  );
}
