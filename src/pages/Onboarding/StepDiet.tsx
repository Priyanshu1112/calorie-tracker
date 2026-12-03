import { Button } from '../../components/Button';
import { Select } from '../../components/Select';
import type { DietType } from './Onboarding';
import type { StepProps } from './StepBasics';

export const DIETS: { value: DietType; label: string }[] = [
  { value: 'veg', label: 'Vegetarian' },
  { value: 'egg', label: 'Eggetarian' },
  { value: 'nonveg', label: 'Non-vegetarian' },
  { value: 'jain', label: 'Jain' },
];

export const ALLERGIES = [
  { value: 'milk', label: 'Milk' },
  { value: 'peanut', label: 'Peanut' },
  { value: 'gluten', label: 'Gluten' },
  { value: 'egg', label: 'Egg' },
  { value: 'soy', label: 'Soy' },
  { value: 'tree nuts', label: 'Tree nuts' },
];

export default function StepDiet({
  form,
  update,
  onNext,
  onBack,
}: StepProps & { onBack: () => void }) {
  const toggle = (v: string) =>
    update({
      allergies: form.allergies.includes(v)
        ? form.allergies.filter((a) => a !== v)
        : [...form.allergies, v],
    });
  return (
    <form
      className="flex flex-1 flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        onNext();
      }}
    >
      <h1 className="text-[28px] font-semibold">Your diet</h1>
      <Select
        label="Diet type"
        value={form.dietType}
        options={DIETS}
        onChange={(e) =>
          update({ dietType: DIETS.find((d) => d.value === e.target.value)?.value ?? 'veg' })
        }
      />
      <fieldset className="flex flex-col gap-2">
        <legend className="text-sm">Allergies</legend>
        <div className="flex flex-wrap gap-2">
          {ALLERGIES.map((a) => {
            const on = form.allergies.includes(a.value);
            return (
              <button
                key={a.value}
                type="button"
                aria-pressed={on}
                onClick={() => toggle(a.value)}
                className={`min-h-[44px] rounded-full border px-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ${
                  on
                    ? 'border-primary bg-primary/10'
                    : 'border-muted/40 bg-surface dark:bg-surface-dark'
                }`}
              >
                {a.label}
              </button>
            );
          })}
        </div>
      </fieldset>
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
