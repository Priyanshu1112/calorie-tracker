import { Button } from '../../components/Button';
import { Input } from '../../components/Input';
import { Select } from '../../components/Select';
import type { Activity } from '../../lib/targets';
import type { FormErrors, OnboardingForm } from './Onboarding';

export interface StepProps {
  form: OnboardingForm;
  update: (patch: Partial<OnboardingForm>) => void;
  onNext: () => void;
}

export const ACTIVITY_OPTIONS: { value: Activity; label: string }[] = [
  { value: 'sedentary', label: 'Sedentary: desk job, little exercise' },
  { value: 'light', label: 'Light: walks or workouts 1-3 days a week' },
  { value: 'moderate', label: 'Moderate: workouts 3-5 days a week' },
  { value: 'very', label: 'Very active: hard training 6-7 days or a physical job' },
];

export default function StepBasics({
  form,
  errors,
  update,
  onNext,
}: StepProps & { errors: FormErrors }) {
  return (
    <form
      className="flex flex-1 flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        onNext();
      }}
    >
      <h1 className="text-[28px] font-semibold">About you</h1>
      <Input
        label="Date of birth"
        type="date"
        value={form.dob}
        error={errors.dob}
        onChange={(e) => update({ dob: e.target.value })}
      />
      <Select
        label="Sex"
        value={form.sex}
        options={[
          { value: 'male', label: 'Male' },
          { value: 'female', label: 'Female' },
        ]}
        onChange={(e) => update({ sex: e.target.value === 'female' ? 'female' : 'male' })}
      />
      <Input
        label="Height (cm)"
        type="number"
        inputMode="decimal"
        value={form.heightCm}
        error={errors.heightCm}
        onChange={(e) => update({ heightCm: e.target.value })}
      />
      <Input
        label="Weight (kg)"
        type="number"
        inputMode="decimal"
        value={form.weightKg}
        error={errors.weightKg}
        onChange={(e) => update({ weightKg: e.target.value })}
      />
      <Select
        label="Activity level"
        value={form.activity}
        options={ACTIVITY_OPTIONS}
        onChange={(e) =>
          update({
            activity: ACTIVITY_OPTIONS.find((o) => o.value === e.target.value)?.value ?? 'moderate',
          })
        }
      />
      <Input
        label="Timezone"
        value={form.timezone}
        error={errors.timezone}
        onChange={(e) => update({ timezone: e.target.value })}
      />
      <div className="mt-auto">
        <Button type="submit" className="w-full">
          Next
        </Button>
      </div>
    </form>
  );
}
