import { useNavigate } from 'react-router-dom';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { Disclaimer } from '../../components/Disclaimer';
import { useStartProgram } from '../../hooks/useProgram';
import { useProfile } from '../../hooks/useProfile';
import { useSession } from '../../hooks/useSession';
import { localToday } from '../../lib/dates';
import { defaultTemplateFor, TEMPLATES } from '../../lib/training';
import type { TemplateId } from '../../lib/training';
import type { PhysiqueGoal } from '../../lib/anime';
import { PHYSIQUES } from '../Onboarding/StepGoal';
import { SafetyCopy } from './TrainingHome';

const BLURB: Record<TemplateId, string> = {
  full_body_3: 'Whole body each session. Simple and beginner friendly.',
  upper_lower_4: 'Upper body and lower body days, twice a week each.',
  ppl_6: 'Push, pull and legs, each twice a week. Needs 6 days.',
  home_3: 'Dumbbells, bands and bodyweight. No gym needed.',
};

export default function PickTemplate() {
  const navigate = useNavigate();
  const { session } = useSession();
  const userId = session?.user.id;
  const { data: profile } = useProfile(userId);
  const start = useStartProgram(userId);
  if (!profile) return <p className="p-4">Loading…</p>;

  const suggested = defaultTemplateFor(profile.physique_goal as PhysiqueGoal);
  const physiqueLabel = PHYSIQUES.find((p) => p.value === profile.physique_goal)?.label ?? '';
  const ids = Object.keys(TEMPLATES) as TemplateId[];

  async function pick(id: TemplateId) {
    const row = await start
      .mutateAsync({ templateId: id, startDate: localToday(profile?.timezone ?? 'UTC') })
      .catch(() => null);
    if (row) navigate('/training', { replace: true });
  }

  return (
    <main className="mx-auto flex max-w-xl flex-col gap-4 px-4 pb-24 pt-2">
      <SafetyCopy />
      <h1 className="text-[28px] font-semibold">Pick a plan</h1>
      <p className="text-sm text-muted dark:text-muted-dark">
        These are suggestions. You choose, and you can change later.
      </p>
      {ids.map((id) => {
        const t = TEMPLATES[id];
        return (
          <Card key={id} className="flex flex-col gap-2" role="group" aria-label={t.name}>
            {id === suggested && (
              <p className="text-sm font-semibold underline">Suggested for {physiqueLabel}</p>
            )}
            <h2 className="text-xl font-semibold">{t.name}</h2>
            <p className="text-sm">{t.daysPerWeek} days a week</p>
            <p className="text-sm text-muted dark:text-muted-dark">{BLURB[id]}</p>
            <Button
              variant={id === suggested ? 'primary' : 'secondary'}
              aria-label={`Start ${t.name}`}
              loading={start.isPending && start.variables?.templateId === id}
              disabled={start.isPending}
              needsInternet
              onClick={() => void pick(id)}
            >
              Start
            </Button>
          </Card>
        );
      })}
      <Disclaimer />
    </main>
  );
}
