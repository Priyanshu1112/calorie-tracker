import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { DOCTOR_MESSAGE, HELPLINE_MESSAGE } from '../../lib/safety';
import type { Target } from '../../api/targets';

export interface StepResultProps {
  target: Target;
  onStart: () => void;
}

export default function StepResult({ target, onStart }: StepResultProps) {
  const showNumbers = !target.hidden && target.kcal !== null;
  return (
    <section className="flex flex-1 flex-col gap-4">
      <h1 className="text-[28px] font-semibold">
        {showNumbers ? 'Your daily targets' : 'Before you start'}
      </h1>
      {showNumbers ? (
        <Card className="flex flex-col gap-3">
          <p>
            <span data-testid="kcal" className="text-[40px] font-semibold">
              {Math.round(target.kcal ?? 0)}
            </span>{' '}
            <span className="text-sm text-muted dark:text-muted-dark">kcal a day</span>
          </p>
          <p className="text-base">
            Protein {Math.round(target.protein_g ?? 0)} g · Fat {Math.round(target.fat_g ?? 0)} g ·
            Carbs {Math.round(target.carbs_g ?? 0)} g
          </p>
          <p className="text-sm text-muted dark:text-muted-dark">
            This is a suggestion from your age, size, activity and goal. You can change it later in
            Settings.
          </p>
        </Card>
      ) : (
        <Card className="flex flex-col gap-3">
          <p role="status">{DOCTOR_MESSAGE}</p>
          <p>{HELPLINE_MESSAGE}</p>
        </Card>
      )}
      <div className="mt-auto">
        <Button className="w-full" onClick={onStart}>
          Start logging
        </Button>
      </div>
    </section>
  );
}
