import { useState } from 'react';
import { Link, Navigate, Outlet } from 'react-router-dom';
import { BottomSheet } from '../../components/BottomSheet';
import { Button } from '../../components/Button';
import { Disclaimer } from '../../components/Disclaimer';
import { useParq } from '../../hooks/useParq';
import { useProfile } from '../../hooks/useProfile';
import { useSession } from '../../hooks/useSession';
import { PARQ_CLEARANCE_MESSAGE } from '../../lib/parq';

// No training screen is reachable without a current PAR-Q; "yes" answers or safety flags need a doctor.
export default function TrainingGate() {
  const { session } = useSession();
  const userId = session?.user.id;
  const { data: profile, isPending: profilePending } = useProfile(userId);
  const { row, state, isPending, isError, save } = useParq(userId, profile?.safety_flags ?? []);
  const [confirming, setConfirming] = useState(false);

  if (isPending || profilePending) return <p className="p-4">Loading…</p>;
  if (isError) return <p className="p-4">Couldn't load. Check internet and refresh.</p>;
  if (state === 'not_started') return <Navigate to="/training/parq" replace />;
  if (state === 'clear' || state === 'cleared_by_doctor') return <Outlet />;

  async function confirm() {
    if (!row) return;
    await save.mutateAsync({ answers: row.answers, doctorCleared: true }).catch(() => null);
    setConfirming(false);
  }

  return (
    <main className="mx-auto flex max-w-xl flex-col gap-4 p-4">
      <h1 className="text-xl font-semibold">Training</h1>
      <p role="alert" className="text-warn">
        {PARQ_CLEARANCE_MESSAGE}
      </p>
      <Button onClick={() => setConfirming(true)}>My doctor has cleared me</Button>
      <Link
        to="/training/parq"
        className="flex min-h-[44px] items-center justify-center rounded-card border border-muted/40 font-semibold"
      >
        Change my answers
      </Link>
      <Disclaimer />
      <BottomSheet open={confirming} onClose={() => setConfirming(false)} title="Doctor clearance">
        <div className="flex flex-col gap-3">
          <p>Only tap this if a doctor has said you can train.</p>
          <Button onClick={() => void confirm()} loading={save.isPending} needsInternet>
            Yes, my doctor said I can train
          </Button>
          <Button variant="secondary" onClick={() => setConfirming(false)}>
            Cancel
          </Button>
        </div>
      </BottomSheet>
    </main>
  );
}
