import { render, screen } from '@testing-library/react';
import type { Target } from '../../../api/targets';
import { DOCTOR_MESSAGE, HELPLINE_MESSAGE, UNDER_18_MESSAGE } from '../../../lib/safety';
import { defaultGoalFor, restoredStep, validateBasics, validateGoal } from '../Onboarding';
import type { OnboardingForm } from '../Onboarding';
import StepResult from '../StepResult';

const base: OnboardingForm = {
  dob: '2000-06-15',
  sex: 'male',
  heightCm: '180',
  weightKg: '65',
  activity: 'moderate',
  timezone: 'Asia/Kolkata',
  goal: 'gain',
  physique: 'v_taper',
  waistCm: '',
  dietType: 'veg',
  allergies: [],
  flags: [],
};
const TODAY = '2026-06-15';

function target(over: Partial<Target>): Target {
  return {
    id: 't',
    user_id: 'u',
    date_from: TODAY,
    kcal: 2815,
    protein_g: 117,
    fat_g: 63,
    carbs_g: 444,
    hidden: false,
    source: 'formula',
    created_at: '',
    deleted_at: null,
    ...over,
  } as unknown as Target;
}

describe('validateBasics', () => {
  it('accepts a valid adult', () => {
    expect(validateBasics(base, TODAY)).toEqual({});
  });
  it('shows the under-18 text for a 17 year old', () => {
    expect(validateBasics({ ...base, dob: '2009-06-15' }, TODAY).dob).toBe(UNDER_18_MESSAGE);
  });
  it('is fine on the 18th birthday', () => {
    expect(validateBasics({ ...base, dob: '2008-06-15' }, TODAY).dob).toBeUndefined();
  });
  it('rejects empty, future and bad values', () => {
    const e = validateBasics(
      { ...base, dob: '', heightCm: '50', weightKg: 'abc', timezone: 'Nope/Zone' },
      TODAY,
    );
    expect(e.dob).toBe('Enter your date of birth.');
    expect(e.heightCm).toContain('120 to 230');
    expect(e.weightKg).toContain('25 to 300');
    expect(e.timezone).toContain('timezone');
    expect(validateBasics({ ...base, dob: '2030-01-01' }, TODAY).dob).toBe(
      'Enter your date of birth.',
    );
  });
});

describe('validateGoal', () => {
  it('allows empty waist', () => {
    expect(validateGoal(base, TODAY)).toEqual({});
  });
  it('rejects an out-of-range waist', () => {
    expect(validateGoal({ ...base, waistCm: '5' }, TODAY).waistCm).toContain('20 to 250');
  });
  it('blocks losing weight at BMI under 18.5', () => {
    expect(validateGoal({ ...base, goal: 'lose', weightKg: '50' }, TODAY).goal).toContain('18.5');
    expect(validateGoal({ ...base, goal: 'lose', weightKg: '80' }, TODAY).goal).toBeUndefined();
  });
});

describe('defaultGoalFor', () => {
  it('follows the fitness-science table', () => {
    expect(defaultGoalFor('lean')).toBe('lose');
    expect(defaultGoalFor('athletic')).toBe('maintain');
    expect(defaultGoalFor('general')).toBe('maintain');
    expect(defaultGoalFor('v_taper')).toBe('gain');
    expect(defaultGoalFor('mass')).toBe('gain');
  });
});

describe('StepResult', () => {
  it('shows kcal and macros for a normal target', () => {
    render(<StepResult target={target({})} onStart={() => undefined} />);
    expect(screen.getByTestId('kcal')).toHaveTextContent('2815');
    expect(screen.getByRole('button', { name: 'Start logging' })).toBeInTheDocument();
  });
  it('hides all numbers for a safety-flagged target and shows the doctor message', () => {
    const { container } = render(
      <StepResult
        target={target({ hidden: true, kcal: null, protein_g: null, fat_g: null, carbs_g: null })}
        onStart={() => undefined}
      />,
    );
    expect(screen.getByText(DOCTOR_MESSAGE)).toBeInTheDocument();
    expect(screen.getByText(HELPLINE_MESSAGE)).toBeInTheDocument();
    expect(screen.queryByTestId('kcal')).toBeNull();
    expect(container.textContent).not.toMatch(/kcal|protein|carbs|fat/i);
  });
});

describe('restoredStep (?step= after a reload)', () => {
  const agreed = { agreed: true, reminders: false };
  it('missing or invalid values give the first step', () => {
    expect(restoredStep(null, base, agreed, TODAY, false)).toBe(0);
    expect(restoredStep('9', base, agreed, TODAY, false)).toBe(0);
    expect(restoredStep('x', base, agreed, TODAY, false)).toBe(0);
  });
  it('keeps a valid step', () => {
    expect(restoredStep('3', base, agreed, TODAY, false)).toBe(3);
  });
  it('never skips consent or invalid basics', () => {
    expect(restoredStep('3', base, { agreed: false, reminders: false }, TODAY, false)).toBe(0);
    expect(restoredStep('3', { ...base, heightCm: '' }, agreed, TODAY, false)).toBe(1);
  });
  it('the result step needs the computed target', () => {
    expect(restoredStep('5', base, agreed, TODAY, false)).toBe(4);
    expect(restoredStep('5', base, agreed, TODAY, true)).toBe(5);
  });
});
