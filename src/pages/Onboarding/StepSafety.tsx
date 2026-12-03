import { Button } from '../../components/Button';
import type { SafetyFlag } from './Onboarding';
import type { StepProps } from './StepBasics';

export const SAFETY_OPTIONS: { value: SafetyFlag; label: string }[] = [
  { value: 'medical', label: 'I have a medical condition affecting diet/exercise' },
  { value: 'pregnancy', label: 'I am pregnant or breastfeeding' },
  { value: 'eating_disorder', label: 'I have or had an eating disorder' },
];

export default function StepSafety({
  form,
  update,
  saving,
  onNext,
  onBack,
}: StepProps & { saving: boolean; onBack: () => void }) {
  const toggle = (v: SafetyFlag) =>
    update({
      flags: form.flags.includes(v) ? form.flags.filter((f) => f !== v) : [...form.flags, v],
    });
  return (
    <form
      className="flex flex-1 flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        onNext();
      }}
    >
      <h1 className="text-[28px] font-semibold">Safety check</h1>
      <p className="text-sm text-muted dark:text-muted-dark">
        Tick any that apply. Leave all empty if none do.
      </p>
      <fieldset className="flex flex-col gap-2">
        <legend className="sr-only">Safety questions</legend>
        {SAFETY_OPTIONS.map((o) => (
          <label
            key={o.value}
            className="flex min-h-[44px] items-center gap-3 rounded-card bg-surface p-3 dark:bg-surface-dark"
          >
            <input
              type="checkbox"
              className="h-5 w-5 accent-primary"
              checked={form.flags.includes(o.value)}
              onChange={() => toggle(o.value)}
            />
            <span>{o.label}</span>
          </label>
        ))}
      </fieldset>
      <div className="mt-auto flex gap-2">
        <Button variant="secondary" onClick={onBack} disabled={saving}>
          Back
        </Button>
        <Button type="submit" className="flex-1" loading={saving}>
          See my targets
        </Button>
      </div>
    </form>
  );
}
