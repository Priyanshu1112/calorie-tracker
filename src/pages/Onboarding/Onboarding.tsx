import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { upsertProfile } from '../../api/profiles';
import { computeTarget } from '../../api/functions';
import type { Target } from '../../api/targets';
import { upsertWeight } from '../../api/weights';
import { Button } from '../../components/Button';
import { Disclaimer } from '../../components/Disclaimer';
import { useToast } from '../../components/Toast';
import { useDraft } from '../../hooks/useDraft';
import { useSession } from '../../hooks/useSession';
import { withParam } from '../../lib/urlParams';
import { ageOn, isValidDateString, localToday } from '../../lib/dates';
import { UNDER_18_MESSAGE, validateOnboarding } from '../../lib/safety';
import { canonicalTimezone } from '../../lib/timezone';
import type { Goal, Sex } from '../../lib/safety';
import type { Activity, PhysiqueGoal } from '../../lib/targets';
import { CONSENT_VERSION } from '../../legal/version';
import StepBasics from './StepBasics';
import StepConsent from './StepConsent';
import type { ConsentState } from './StepConsent';
import StepDiet from './StepDiet';
import StepGoal from './StepGoal';
import StepResult from './StepResult';
import StepSafety from './StepSafety';

export type DietType = 'veg' | 'egg' | 'nonveg' | 'jain';
export type SafetyFlag = 'medical' | 'pregnancy' | 'eating_disorder';

export interface OnboardingForm {
  dob: string;
  sex: Sex;
  heightCm: string;
  weightKg: string;
  activity: Activity;
  timezone: string;
  goal: Goal;
  physique: PhysiqueGoal;
  waistCm: string;
  dietType: DietType;
  allergies: string[];
  flags: SafetyFlag[];
}

export type FormErrors = Partial<
  Record<'dob' | 'heightCm' | 'weightKg' | 'timezone' | 'waistCm' | 'goal', string>
>;

// Onboarding suggests a default goal per physique (fitness-science): lean -> lose, athletic/general -> maintain, others -> gain.
export function defaultGoalFor(physique: PhysiqueGoal): Goal {
  if (physique === 'lean') return 'lose';
  if (physique === 'athletic' || physique === 'general') return 'maintain';
  return 'gain';
}

function validTimezone(tz: string): boolean {
  try {
    localToday(tz);
    return tz.trim() !== '';
  } catch {
    return false;
  }
}

function inRange(text: string, min: number, max: number): boolean {
  const n = Number(text);
  return text.trim() !== '' && Number.isFinite(n) && n >= min && n <= max;
}

// Ranges match the database checks (height 120-230, weight 25-300, waist 20-250).
export function validateBasics(f: OnboardingForm, today: string): FormErrors {
  const errors: FormErrors = {};
  if (!isValidDateString(f.dob) || f.dob > today) {
    errors.dob = 'Enter your date of birth.';
  } else if (ageOn(f.dob, today) < 18) {
    errors.dob = UNDER_18_MESSAGE;
  }
  if (!inRange(f.heightCm, 120, 230)) errors.heightCm = 'Enter your height in cm (120 to 230).';
  if (!inRange(f.weightKg, 25, 300)) errors.weightKg = 'Enter your weight in kg (25 to 300).';
  if (!validTimezone(f.timezone)) errors.timezone = 'Enter a valid timezone, like Asia/Kolkata.';
  return errors;
}

// Goal step: optional waist, plus the shared low-BMI rule (no weight loss under BMI 18.5).
export function validateGoal(f: OnboardingForm, today: string): FormErrors {
  const errors: FormErrors = {};
  if (f.waistCm.trim() !== '' && !inRange(f.waistCm, 20, 250)) {
    errors.waistCm = 'Enter your waist in cm (20 to 250), or leave it empty.';
  }
  if (isValidDateString(f.dob)) {
    const result = validateOnboarding({
      age: ageOn(f.dob, today),
      kg: Number(f.weightKg),
      cm: Number(f.heightCm),
      goal: f.goal,
    });
    if (!result.ok && result.errors.goal) {
      errors.goal =
        "Your BMI is under 18.5, so we can't suggest losing weight. Pick Maintain or Gain.";
    }
  }
  return errors;
}

const STEPS = ['Consent', 'Basics', 'Goal', 'Diet', 'Safety', 'Result'] as const;

function browserTimezone(): string {
  try {
    return canonicalTimezone(Intl.DateTimeFormat().resolvedOptions().timeZone);
  } catch {
    return 'Asia/Kolkata';
  }
}

function initialForm(): OnboardingForm {
  return {
    dob: '',
    sex: 'male',
    heightCm: '',
    weightKg: '',
    activity: 'moderate',
    timezone: browserTimezone(),
    goal: defaultGoalFor('v_taper'),
    physique: 'v_taper',
    waistCm: '',
    dietType: 'veg',
    allergies: [],
    flags: [],
  };
}

/**
 * Step from ?step=, validated: never past a step whose inputs are missing or invalid (a reload or
 * an edited URL can't skip consent or validation). The result step needs the computed target.
 */
export function restoredStep(
  raw: string | null,
  form: OnboardingForm,
  consent: ConsentState,
  today: string,
  hasTarget: boolean,
): number {
  const n = raw !== null && /^[0-5]$/.test(raw) ? Number(raw) : 0;
  if (n === 5 && hasTarget) return 5;
  if (n >= 1 && !consent.agreed) return 0;
  if (n >= 2 && Object.keys(validateBasics(form, today)).length > 0) return 1;
  if (n >= 3 && Object.keys(validateGoal(form, today)).length > 0) return 2;
  return Math.min(n, 4);
}

function isUnder18Error(error: { message?: string } | null): boolean {
  return Boolean(error?.message?.includes('AGE_UNDER_18'));
}

export default function Onboarding() {
  const toast = useToast();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { session } = useSession();
  // The form (health data) is a sessionStorage draft; only the step number is in the URL (?step=).
  const [form, setForm, clearForm] = useDraft<OnboardingForm>('onboarding', initialForm());
  const [consent, setConsent, clearConsent] = useDraft<ConsentState>('onboarding-consent', {
    agreed: false,
    reminders: false,
  });
  const [params, setParams] = useSearchParams();
  const [target, setTarget] = useState<Target | null>(null);
  const today = validTimezone(form.timezone) ? localToday(form.timezone) : localToday('UTC');
  const step = restoredStep(params.get('step'), form, consent, today, target !== null);
  const setStep = (next: number | ((s: number) => number)) => {
    const n = typeof next === 'function' ? next(step) : next;
    setParams((p) => withParam(p, 'step', String(n), '0'), { replace: true });
  };
  const [errors, setErrors] = useState<FormErrors>({});
  const [saving, setSaving] = useState(false);
  const [blocked, setBlocked] = useState(false);

  const update = (patch: Partial<OnboardingForm>) => setForm((f) => ({ ...f, ...patch }));

  function back() {
    setErrors({});
    setBlocked(false);
    setStep((s) => Math.max(0, s - 1));
  }

  function next() {
    const found =
      step === 1 ? validateBasics(form, today) : step === 2 ? validateGoal(form, today) : {};
    setErrors(found);
    if (found.dob === UNDER_18_MESSAGE) {
      setBlocked(true);
      return;
    }
    if (Object.keys(found).length > 0) return;
    setStep((s) => s + 1);
  }

  async function save() {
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
        consent_version: CONSENT_VERSION,
        consent_at: new Date().toISOString(),
      });
      if (pErr) {
        if (isUnder18Error(pErr)) {
          setBlocked(true);
          setStep(1);
        } else {
          toast.show("Couldn't save. Check internet and try again.", 'error');
        }
        return;
      }
      const { error: wErr } = await upsertWeight(today, Number(form.weightKg));
      if (wErr) {
        toast.show("Couldn't save your weight. Check internet and try again.", 'error');
        return;
      }
      const res = await computeTarget();
      if (res.error || !res.data) {
        toast.show("Couldn't work out your targets. Check internet and try again.", 'error');
        return;
      }
      setTarget(res.data.target);
      clearForm();
      clearConsent();
      setStep(5);
    } finally {
      setSaving(false);
    }
  }

  async function finish() {
    await queryClient.invalidateQueries({ queryKey: ['profile', session?.user.id] });
    void navigate('/today', { replace: true });
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-xl flex-col gap-4 px-4 py-4 text-text dark:text-text-dark">
      <ol aria-label="Progress" className="flex items-center justify-center gap-2">
        {STEPS.map((name, i) => (
          <li
            key={name}
            aria-current={i === step ? 'step' : undefined}
            aria-label={`Step ${i + 1} of ${STEPS.length}: ${name}`}
            className={`h-2 w-2 rounded-full ${i === step ? 'bg-primary' : i < step ? 'bg-primary/50' : 'bg-muted/40'}`}
          />
        ))}
      </ol>
      {blocked ? (
        <section className="flex flex-1 flex-col gap-4">
          <h1 className="text-[28px] font-semibold">Sorry</h1>
          <p role="alert" className="text-base">
            {UNDER_18_MESSAGE}
          </p>
          <Button
            variant="secondary"
            onClick={() => {
              setErrors({});
              setBlocked(false);
              setStep(1);
            }}
          >
            Back
          </Button>
        </section>
      ) : (
        <>
          {step === 0 && (
            <StepConsent
              value={consent}
              onChange={(patch) => setConsent((c) => ({ ...c, ...patch }))}
              onNext={() => setStep(1)}
            />
          )}
          {step === 1 && <StepBasics form={form} errors={errors} update={update} onNext={next} />}
          {step === 2 && (
            <StepGoal form={form} errors={errors} update={update} onNext={next} onBack={back} />
          )}
          {step === 3 && <StepDiet form={form} update={update} onNext={next} onBack={back} />}
          {step === 4 && (
            <StepSafety
              form={form}
              update={update}
              saving={saving}
              onNext={() => void save()}
              onBack={back}
            />
          )}
          {step === 5 && target && <StepResult target={target} onStart={() => void finish()} />}
        </>
      )}
      <Disclaimer />
    </main>
  );
}
