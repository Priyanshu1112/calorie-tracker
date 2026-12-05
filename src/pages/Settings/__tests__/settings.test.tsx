import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { vi } from 'vitest';
import type { Profile } from '../../../api/profiles';
import type { Target } from '../../../api/targets';
import { ToastProvider } from '../../../components/Toast';
import { DOCTOR_MESSAGE, HELPLINE_MESSAGE } from '../../../lib/safety';
import { profileToForm } from '../ProfileForm';
import TargetsForm, { clampMessage, parseOverride } from '../TargetsForm';

const api = vi.hoisted(() => ({
  computeTarget: vi.fn(),
  currentTarget: vi.fn(),
}));
vi.mock('../../../api/functions', () => ({ computeTarget: api.computeTarget }));
vi.mock('../../../api/targets', () => ({ currentTarget: api.currentTarget }));

const profile: Profile = {
  user_id: 'u',
  dob: '2000-06-15',
  sex: 'male',
  height_cm: 180,
  activity: 'moderate',
  goal: 'gain',
  physique_goal: 'v_taper',
  diet_type: 'veg',
  allergies: ['milk'],
  timezone: 'Asia/Kolkata',
  waist_cm: null,
  safety_flags: [],
  consent_at: null,
  consent_version: null,
  created_at: '',
  updated_at: '',
  last_active_at: '',
  inactivity_notice_at: null,
};

const target = (over: Partial<Target> = {}): Target =>
  ({
    id: 't',
    user_id: 'u',
    date_from: '2026-06-15',
    kcal: 2815,
    protein_g: 117,
    fat_g: 63,
    carbs_g: 444,
    hidden: false,
    source: 'formula',
    created_at: '',
    deleted_at: null,
    ...over,
  }) as Target;

function wrap(ui: ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <ToastProvider>{ui}</ToastProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  window.sessionStorage.clear();
  api.computeTarget.mockReset();
  api.currentTarget.mockReset();
});

describe('clampMessage', () => {
  it('names the floor and the limit code', () => {
    expect(clampMessage(1655, ['FLOOR'])).toBe(
      'Minimum safe calories for you is 1,655. Limit applied: minimum safe calories.',
    );
  });
  it('names the deficit and surplus caps', () => {
    expect(clampMessage(1924, ['MAX_DEFICIT'])).toContain('Limit applied: maximum 25% deficit.');
    expect(clampMessage(3065, ['MAX_SURPLUS'])).toContain('maximum +500 surplus');
    expect(clampMessage(2400, ['LOW_BMI_NO_DEFICIT'])).toContain('Limit applied: no deficit below BMI 18.5.');
    expect(clampMessage(2400, ['UNKNOWN'])).toContain('Limit applied: safety limit.');
    expect(clampMessage(3065, ['MAX_SURPLUS'])).toContain('3,065');
  });
  it('lists every code and describes the last one', () => {
    const m = clampMessage(1655, ['MAX_DEFICIT', 'FLOOR']);
    expect(m).toContain('Minimum safe calories');
    expect(m).toContain('Limit applied: maximum 25% deficit, minimum safe calories.');
  });
  it('is null when nothing was clamped', () => {
    expect(clampMessage(2200, [])).toBeNull();
  });
});

describe('parseOverride', () => {
  it('accepts whole numbers above zero', () => {
    expect(parseOverride('1000')).toBe(1000);
    expect(parseOverride(' 2200 ')).toBe(2200);
  });
  it('rejects empty, zero, decimals and text', () => {
    expect(parseOverride('')).toBeNull();
    expect(parseOverride('0')).toBeNull();
    expect(parseOverride('12.5')).toBeNull();
    expect(parseOverride('-5')).toBeNull();
    expect(parseOverride('abc')).toBeNull();
  });
});

describe('profileToForm', () => {
  it('maps a stored profile and weight to the onboarding form', () => {
    const f = profileToForm({ ...profile, waist_cm: 80, safety_flags: ['medical'] }, 65);
    expect(f).toMatchObject({
      dob: '2000-06-15',
      heightCm: '180',
      weightKg: '65',
      waistCm: '80',
      goal: 'gain',
      physique: 'v_taper',
      dietType: 'veg',
      allergies: ['milk'],
      flags: ['medical'],
    });
  });
  it('uses empty strings for missing weight and waist', () => {
    const f = profileToForm(profile, null);
    expect(f.weightKg).toBe('');
    expect(f.waistCm).toBe('');
  });
});

describe('TargetsForm', () => {
  it('shows the doctor message and no numbers for a flagged user', () => {
    const { container } = wrap(
      <TargetsForm profile={{ ...profile, safety_flags: ['pregnancy'] }} userId="u" />,
    );
    expect(screen.getByText(DOCTOR_MESSAGE)).toBeInTheDocument();
    expect(screen.getByText(HELPLINE_MESSAGE)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Set my own calories' })).toBeNull();
    expect(container.textContent).not.toMatch(/kcal/i);
    expect(api.currentTarget).not.toHaveBeenCalled();
  });

  it('shows the current target and source', async () => {
    api.currentTarget.mockResolvedValue({ data: target({ source: 'manual' }), error: null });
    wrap(<TargetsForm profile={profile} userId="u" />);
    expect(await screen.findByTestId('settings-kcal')).toHaveTextContent('2815');
    expect(screen.getByText('Source: Set by you')).toBeInTheDocument();
  });

  it('sends the override and shows the clamp message', async () => {
    api.currentTarget.mockResolvedValue({ data: target(), error: null });
    api.computeTarget.mockResolvedValue({
      data: { target: target({ kcal: 1655, source: 'manual' }), clampedBy: ['FLOOR'] },
      error: null,
    });
    wrap(<TargetsForm profile={profile} userId="u" />);
    await screen.findByTestId('settings-kcal');
    await userEvent.type(screen.getByLabelText('Your own calories (kcal a day)'), '1000');
    await userEvent.click(screen.getByRole('button', { name: 'Set my own calories' }));
    await waitFor(() => expect(api.computeTarget).toHaveBeenCalledWith(1000));
    expect(await screen.findByTestId('clamp-message')).toHaveTextContent(
      'Minimum safe calories for you is 1,655.',
    );
  });

  it('rejects a non-number without calling the function', async () => {
    api.currentTarget.mockResolvedValue({ data: target(), error: null });
    wrap(<TargetsForm profile={profile} userId="u" />);
    await screen.findByTestId('settings-kcal');
    await userEvent.click(screen.getByRole('button', { name: 'Set my own calories' }));
    expect(screen.getByText(/whole number/)).toBeInTheDocument();
    expect(api.computeTarget).not.toHaveBeenCalled();
  });
});
