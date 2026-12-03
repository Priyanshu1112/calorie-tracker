import { Button } from '../../components/Button';
import { Input } from '../../components/Input';
import type { Goal } from '../../lib/safety';
import type { PhysiqueGoal } from '../../lib/targets';
import { defaultGoalFor } from './Onboarding';
import type { FormErrors } from './Onboarding';
import type { StepProps } from './StepBasics';

export const GOALS: { value: Goal; label: string }[] = [
  { value: 'gain', label: 'Gain' },
  { value: 'lose', label: 'Lose' },
  { value: 'maintain', label: 'Maintain' },
];

export const PHYSIQUES: { value: PhysiqueGoal; label: string; text: string }[] = [
  { value: 'v_taper', label: 'V-taper', text: 'Broad shoulders and a narrow waist.' },
  { value: 'aesthetic', label: 'Aesthetic', text: 'Balanced, proportionate muscle all over.' },
  { value: 'mass', label: 'Mass', text: 'Build size and bodyweight.' },
  { value: 'strength', label: 'Strength', text: 'Get stronger on the big lifts.' },
  { value: 'lean', label: 'Lean', text: 'Lower body fat with visible definition.' },
  { value: 'athletic', label: 'Athletic', text: 'Fit, fast and capable.' },
  { value: 'general', label: 'General fitness', text: 'Stay healthy and feel good.' },
];

const choice = (on: boolean) =>
  `min-h-[44px] rounded-card border px-3 py-2 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ${
    on ? 'border-primary bg-primary/10' : 'border-muted/40 bg-surface dark:bg-surface-dark'
  }`;

export default function StepGoal({
  form,
  errors,
  update,
  onNext,
  onBack,
}: StepProps & { errors: FormErrors; onBack: () => void }) {
  return (
    <form
      className="flex flex-1 flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        onNext();
      }}
    >
      <h1 className="text-[28px] font-semibold">Your goal</h1>
      <div role="radiogroup" aria-label="Goal" className="grid grid-cols-3 gap-2">
        {GOALS.map((g) => (
          <button
            key={g.value}
            type="button"
            role="radio"
            aria-checked={form.goal === g.value}
            className={`${choice(form.goal === g.value)} text-center`}
            onClick={() => update({ goal: g.value })}
          >
            {g.label}
          </button>
        ))}
      </div>
      {errors.goal && (
        <p role="alert" className="text-sm text-danger">
          {errors.goal}
        </p>
      )}
      <div role="radiogroup" aria-label="Physique goal" className="flex flex-col gap-2">
        {PHYSIQUES.map((p) => (
          <button
            key={p.value}
            type="button"
            role="radio"
            aria-checked={form.physique === p.value}
            className={choice(form.physique === p.value)}
            onClick={() => update({ physique: p.value, goal: defaultGoalFor(p.value) })}
          >
            <span className="block text-base font-semibold">{p.label}</span>
            <span className="block text-sm text-muted dark:text-muted-dark">{p.text}</span>
          </button>
        ))}
      </div>
      <Input
        label="Waist (cm), optional"
        type="number"
        inputMode="decimal"
        value={form.waistCm}
        error={errors.waistCm}
        onChange={(e) => update({ waistCm: e.target.value })}
      />
      <div className="mt-auto flex gap-2">
        <Button variant="secondary" onClick={onBack}>
          Back
        </Button>
        <Button type="submit" className="flex-1">
          Next
        </Button>
      </div>
    </form>
  );
}
