import { useState } from 'react';
import { useDraft } from '../../hooks/useDraft';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { computeTarget } from '../../api/functions';
import { upsertProfile } from '../../api/profiles';
import type { Profile } from '../../api/profiles';
import { listWeights, upsertWeight } from '../../api/weights';
import type { Weight } from '../../api/weights';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { Input } from '../../components/Input';
import { Select } from '../../components/Select';
import { useToast } from '../../components/Toast';
import { localToday } from '../../lib/dates';
import { UNDER_18_MESSAGE } from '../../lib/safety';
import type { Goal, Sex } from '../../lib/safety';
import type { Activity, PhysiqueGoal } from '../../lib/targets';
import { defaultGoalFor, validateBasics, validateGoal } from '../Onboarding/Onboarding';
import type { DietType, FormErrors, OnboardingForm, SafetyFlag } from '../Onboarding/Onboarding';
import { ACTIVITY_OPTIONS } from '../Onboarding/StepBasics';
import { ALLERGIES, DIETS } from '../Onboarding/StepDiet';
import { GOALS, PHYSIQUES } from '../Onboarding/StepGoal';
import { SAFETY_OPTIONS } from '../Onboarding/StepSafety';

const pick = <T extends string>(options: { value: T }[], v: string, fallback: T): T =>
  options.find((o) => o.value === v)?.value ?? fallback;

// Turns a stored profile (plus the latest weight) into the same form the onboarding uses.
export function profileToForm(p: Profile, weightKg: number | null): OnboardingForm {
  const sex: Sex = p.sex === 'female' ? 'female' : 'male';
  return {
    dob: p.dob,
    sex,
    heightCm: String(p.height_cm),
    weightKg: weightKg === null ? '' : String(weightKg),
    activity: pick<Activity>(ACTIVITY_OPTIONS, p.activity, 'moderate'),
    timezone: p.timezone,
    goal: pick<Goal>(GOALS, p.goal, 'maintain'),
    physique: pick<PhysiqueGoal>(PHYSIQUES, p.physique_goal, 'general'),
    waistCm: p.waist_cm === null ? '' : String(p.waist_cm),
    dietType: pick<DietType>(DIETS, p.diet_type, 'veg'),
    allergies: p.allergies,
    flags: SAFETY_OPTIONS.map((o) => o.value).filter((f) => p.safety_flags.includes(f)),
  };
}

function validateAll(f: OnboardingForm, today: string): FormErrors {
  return { ...validateGoal(f, today), ...validateBasics(f, today) };
}

function tzToday(tz: string): string {
  try {
    return localToday(tz);
  } catch {
    return localToday('UTC');
  }
}

const choice = (on: boolean) =>
  `min-h-[44px] rounded-full border px-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ${
    on ? 'border-primary bg-primary/10' : 'border-muted/40 bg-surface dark:bg-surface-dark'
  }`;

function Editor({
  profile,
  weightKg,
  userId,
}: {
  profile: Profile;
  weightKg: number | null;
  userId: string;
}) {
  const toast = useToast();
  const queryClient = useQueryClient();
  // Unsaved edits are a session draft (health data never in the URL); cleared after saving.
  const [form, setForm, clearForm] = useDraft<OnboardingForm>(
    'profile-form',
    profileToForm(profile, weightKg),
  );
  const [errors, setErrors] = useState<FormErrors>({});
  const [saving, setSaving] = useState(false);
  const update = (patch: Partial<OnboardingForm>) => setForm((f) => ({ ...f, ...patch }));
  const today = tzToday(form.timezone);

  async function save() {
    const found = validateAll(form, today);
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    setSaving(true);
    try {
      const { error: pErr } = await upsertProfile({
        dob: form.dob,
        sex: form.sex,
        height_cm: Number(form.heightCm),
        activity: form.activity,
        goal: form.goal,
        physique_goal: form.physique,
        diet_type: form.dietType,
        allergies: form.allergies,
        timezone: form.timezone,
        waist_cm: form.waistCm.trim() === '' ? null : Number(form.waistCm),
        safety_flags: form.flags,
      });
      if (pErr) {
        if (pErr.message?.includes('AGE_UNDER_18')) setErrors({ dob: UNDER_18_MESSAGE });
        else toast.show("Couldn't save. Check internet and try again.", 'error');
        return;
      }
      if (Number(form.weightKg) !== weightKg) {
        const { error: wErr } = await upsertWeight(today, Number(form.weightKg));
        if (wErr) {
          toast.show("Couldn't save your weight. Check internet and try again.", 'error');
          return;
        }
      }
      const res = await computeTarget();
      if (res.error || !res.data) {
        toast.show("Saved, but couldn't update your targets. Try again.", 'error');
      } else {
        toast.show('Saved. Your targets are updated.', 'success');
      }
      clearForm();
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['profile', userId] }),
        queryClient.invalidateQueries({ queryKey: ['target', userId] }),
        queryClient.invalidateQueries({ queryKey: ['latest-weight', userId] }),
      ]);
    } finally {
      setSaving(false);
    }
  }

  const toggle = <T extends string>(list: T[], v: T): T[] =>
    list.includes(v) ? list.filter((x) => x !== v) : [...list, v];

  return (
    <Card>
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        <h2 className="text-xl font-semibold">Your profile</h2>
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
          onChange={(e) => update({ activity: pick(ACTIVITY_OPTIONS, e.target.value, 'moderate') })}
        />
        <Input
          label="Timezone"
          value={form.timezone}
          error={errors.timezone}
          onChange={(e) => update({ timezone: e.target.value })}
        />
        <div role="radiogroup" aria-label="Goal" className="grid grid-cols-3 gap-2">
          {GOALS.map((g) => (
            <button
              key={g.value}
              type="button"
              role="radio"
              aria-checked={form.goal === g.value}
              className={choice(form.goal === g.value)}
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
        <Select
          label="Physique goal"
          value={form.physique}
          options={PHYSIQUES}
          onChange={(e) => {
            const physique = pick(PHYSIQUES, e.target.value, 'general');
            update({ physique, goal: defaultGoalFor(physique) });
          }}
        />
        <Input
          label="Waist (cm), optional"
          type="number"
          inputMode="decimal"
          value={form.waistCm}
          error={errors.waistCm}
          onChange={(e) => update({ waistCm: e.target.value })}
        />
        <Select
          label="Diet type"
          value={form.dietType}
          options={DIETS}
          onChange={(e) => update({ dietType: pick(DIETS, e.target.value, 'veg') })}
        />
        <fieldset className="flex flex-col gap-2">
          <legend className="text-sm">Allergies</legend>
          <div className="flex flex-wrap gap-2">
            {ALLERGIES.map((a) => (
              <button
                key={a.value}
                type="button"
                aria-pressed={form.allergies.includes(a.value)}
                className={choice(form.allergies.includes(a.value))}
                onClick={() => update({ allergies: toggle(form.allergies, a.value) })}
              >
                {a.label}
              </button>
            ))}
          </div>
        </fieldset>
        <fieldset className="flex flex-col gap-2">
          <legend className="text-sm">Safety questions</legend>
          {SAFETY_OPTIONS.map((o) => (
            <label
              key={o.value}
              className="flex min-h-[44px] items-center gap-3 rounded-card border border-muted/40 p-3"
            >
              <input
                type="checkbox"
                className="h-5 w-5 accent-primary"
                checked={form.flags.includes(o.value)}
                onChange={() => update({ flags: toggle<SafetyFlag>(form.flags, o.value) })}
              />
              <span>{o.label}</span>
            </label>
          ))}
        </fieldset>
        <Button type="submit" loading={saving} needsInternet className="w-full">
          Save profile
        </Button>
      </form>
    </Card>
  );
}

export default function ProfileForm({ profile, userId }: { profile: Profile; userId: string }) {
  const weight = useQuery({
    queryKey: ['latest-weight', userId],
    queryFn: async (): Promise<number | null> => {
      const { data, error } = await listWeights('1900-01-01', tzToday(profile.timezone));
      if (error) throw error;
      const rows = (data ?? []) as Weight[];
      const last = rows[rows.length - 1];
      return last ? Number(last.kg) : null;
    },
  });
  if (weight.isPending) return <p>Loading…</p>;
  if (weight.isError)
    return <p role="alert">Couldn't load your profile. Check internet and refresh.</p>;
  // key remounts the editor when the saved profile changes so the form shows what is stored.
  return (
    <Editor
      key={`${profile.updated_at}-${weight.data ?? ''}`}
      profile={profile}
      weightKg={weight.data}
      userId={userId}
    />
  );
}
