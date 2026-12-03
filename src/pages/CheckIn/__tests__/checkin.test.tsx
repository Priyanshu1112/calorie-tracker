import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Adjustment } from '../../../api/adjustments';
import type { Profile } from '../../../api/profiles';
import type { Target } from '../../../api/targets';
import { ToastProvider } from '../../../components/Toast';
import { adjustmentText } from '../AdjustmentCard';
import CheckIn from '../CheckIn';

const api = vi.hoisted(() => ({
  getProfile: vi.fn(),
  currentTarget: vi.fn(),
  runWeeklyAdjust: vi.fn(),
  respond: vi.fn(),
  listWeights: vi.fn(),
}));

vi.mock('../../../hooks/useSession', () => ({
  useSession: () => ({ session: { user: { id: 'u1' } }, loading: false }),
}));
vi.mock('../../../api/profiles', () => ({
  getProfile: api.getProfile,
  touchActive: vi.fn().mockResolvedValue({ error: null }),
}));
vi.mock('../../../api/targets', () => ({ currentTarget: api.currentTarget }));
vi.mock('../../../api/functions', () => ({ runWeeklyAdjust: api.runWeeklyAdjust }));
vi.mock('../../../api/adjustments', () => ({
  respond: api.respond,
  latestAdjustment: vi.fn().mockResolvedValue({ data: null, error: null }),
}));
vi.mock('../../../api/weights', () => ({ listWeights: api.listWeights }));

const profile = (over: Partial<Profile> = {}): Profile => ({
  user_id: 'u1',
  dob: '1998-01-01',
  sex: 'female',
  height_cm: 165,
  activity: 'moderate',
  goal: 'gain',
  physique_goal: 'general',
  diet_type: 'veg',
  allergies: [],
  timezone: 'Asia/Kolkata',
  waist_cm: null,
  safety_flags: [],
  consent_at: null,
  consent_version: null,
  created_at: '',
  updated_at: '',
  last_active_at: '',
  inactivity_notice_at: null,
  ...over,
});

const target = (over: Partial<Target> = {}): Target => ({
  id: 't',
  user_id: 'u1',
  date_from: '2020-01-01',
  kcal: 2000,
  protein_g: 120,
  fat_g: 60,
  carbs_g: 250,
  hidden: false,
  source: 'formula',
  created_at: '',
  updated_at: '',
  deleted_at: null,
  ...over,
});

const adjustment = (over: Partial<Adjustment> = {}): Adjustment => ({
  id: 'a1',
  user_id: 'u1',
  week_start: '2026-06-01',
  old_kcal: 2000,
  new_kcal: 2150,
  reason: 'GAIN_SLOW',
  status: 'pending',
  inputs: { completeDays: 6, weeklyChange: 0.1, avgIntake: 1980 },
  created_at: '',
  updated_at: '',
  deleted_at: null,
  ...over,
});

function renderPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <ToastProvider>
        <MemoryRouter>
          <CheckIn />
        </MemoryRouter>
      </ToastProvider>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  api.getProfile.mockResolvedValue({ data: profile(), error: null });
  api.currentTarget.mockResolvedValue({ data: target(), error: null });
  api.runWeeklyAdjust.mockResolvedValue({ data: adjustment(), error: null });
  api.respond.mockResolvedValue({ data: null, error: null });
  api.listWeights.mockResolvedValue({ data: [], error: null });
});

describe('adjustmentText', () => {
  const t = (reason: string, oldKcal: number | null, newKcal: number | null, hide = false) =>
    adjustmentText({ reason, oldKcal, newKcal }, hide);
  it('writes the card text for every reason code', () => {
    expect(t('ON_TRACK', 2000, null)).toBe("You're on track. Keep your calories at 2000.");
    expect(t('GAIN_SLOW', 2000, 2150)).toBe(
      "You're gaining slower than planned. New target: 2150 kcal (+150 a day).",
    );
    expect(t('GAIN_FAST', 2500, 2400)).toBe(
      "You're gaining faster than planned. New target: 2400 kcal (-100 a day).",
    );
    expect(t('LOSE_SLOW', 2000, 1900)).toBe(
      "You're losing slower than planned. New target: 1900 kcal (-100 a day).",
    );
    expect(t('LOSE_FAST_DELTA', 1800, 1900)).toBe(
      "You're losing a bit faster than planned. New target: 1900 kcal (+100 a day).",
    );
    expect(t('LOSING_TOO_FAST', 1800, 1950)).toBe(
      "You're losing weight too fast. New target: 1950 kcal (+150 a day).",
    );
    expect(t('ADJUST', 2300, 2250)).toBe(
      'Your weight moved away from maintenance. New target: 2250 kcal (-50 a day).',
    );
    expect(t('NOT_ENOUGH_DATA', 2000, null)).toBe(
      'Log 5 complete days and 6 weigh-ins to get a suggestion.',
    );
    expect(t('WEIGHT_SPIKE', 2000, null)).toBe(
      'Your weight jumped a lot this week (water/salt). No change this week.',
    );
    expect(t('SAFETY', null, null)).toBeNull();
  });
  it('never contains a calorie number when kcal is hidden', () => {
    for (const r of ['ON_TRACK', 'GAIN_SLOW', 'LOSING_TOO_FAST', 'ADJUST']) {
      const text = t(r, 2000, 2150, true);
      expect(text === null || !/\d/.test(text)).toBe(true);
    }
  });
});

describe('CheckIn page', () => {
  it('shows the summary and the card, and Accept calls respond_adjustment', async () => {
    renderPage();
    expect(
      await screen.findByText(
        "You're gaining slower than planned. New target: 2150 kcal (+150 a day).",
      ),
    ).toBeInTheDocument();
    expect(screen.getByText('6/7')).toBeInTheDocument();
    expect(screen.getByText('+0.1 kg')).toBeInTheDocument();
    expect(screen.getByText('1980 kcal')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Accept' }));
    await waitFor(() => expect(api.respond).toHaveBeenCalledWith('a1', true));
    expect(await screen.findByText(/Target updated/)).toBeInTheDocument();
  });

  it('Dismiss calls respond_adjustment with accept=false', async () => {
    renderPage();
    await userEvent.click(await screen.findByRole('button', { name: 'Dismiss' }));
    await waitFor(() => expect(api.respond).toHaveBeenCalledWith('a1', false));
  });

  it('SAFETY has no card, and a flagged profile shows no kcal anywhere', async () => {
    api.getProfile.mockResolvedValue({
      data: profile({ safety_flags: ['ed_history'] }),
      error: null,
    });
    api.currentTarget.mockResolvedValue({
      data: target({ hidden: true, kcal: null, protein_g: null, fat_g: null, carbs_g: null }),
      error: null,
    });
    api.runWeeklyAdjust.mockResolvedValue({
      data: adjustment({
        reason: 'SAFETY',
        status: 'no_change',
        old_kcal: null,
        new_kcal: null,
        inputs: {},
      }),
      error: null,
    });
    renderPage();
    expect(await screen.findByText(/turned off for your profile/)).toBeInTheDocument();
    expect(screen.queryByTestId('adjustment-card')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Accept' })).toBeNull();
    expect(document.body.textContent).not.toMatch(/kcal/i);
  });

  it('a flagged profile with a stale pending row still shows no kcal and no card', async () => {
    api.getProfile.mockResolvedValue({
      data: profile({ safety_flags: ['ed_history'] }),
      error: null,
    });
    renderPage();
    await waitFor(() => expect(api.runWeeklyAdjust).toHaveBeenCalled());
    await screen.findByText('Last week');
    expect(screen.queryByTestId('adjustment-card')).toBeNull();
    expect(document.body.textContent).not.toMatch(/kcal/i);
  });

  it('NOT_ENOUGH_DATA shows the hint without buttons', async () => {
    api.runWeeklyAdjust.mockResolvedValue({
      data: adjustment({
        reason: 'NOT_ENOUGH_DATA',
        status: 'no_change',
        new_kcal: null,
        inputs: { completeDays: 2, recentWeighIns: 1 },
      }),
      error: null,
    });
    renderPage();
    expect(
      await screen.findByText('Log 5 complete days and 6 weigh-ins to get a suggestion.'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Accept' })).toBeNull();
    expect(screen.getByText('Not enough data')).toBeInTheDocument();
  });
});
