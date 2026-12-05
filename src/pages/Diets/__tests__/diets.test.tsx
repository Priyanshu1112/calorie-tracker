import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { MealPlanItem } from '../../../api/mealPlans';
import { ToastProvider } from '../../../components/Toast';
import { DOCTOR_MESSAGE, HELPLINE_MESSAGE } from '../../../lib/safety';
import { POSTED_DIET_NO_TARGETS, POSTED_DIET_OUT_OF_RANGE } from '../../../lib/postedDietFit';
import DietPage from '../DietPage';
import DietsHome from '../DietsHome';
import { OWN_FOODS_TEXT, PublishDietSheet } from '../PublishDietSheet';

interface Fixture {
  profile: {
    timezone: string;
    diet_type: string;
    safety_flags: string[];
    sex: string;
    dob: string;
    height_cm: number;
    activity: string;
  };
  target: { hidden: boolean } | null;
  weight: number | null;
  diet: Record<string, unknown>;
  listPostedDietsPage: ReturnType<typeof vi.fn>;
  publishDiet: ReturnType<typeof vi.fn>;
}

const m = vi.hoisted((): Fixture => ({
  profile: {
    timezone: 'Asia/Kolkata',
    diet_type: 'veg',
    safety_flags: [],
    sex: 'male',
    dob: '1998-01-01',
    height_cm: 180,
    activity: 'moderate',
  },
  target: { hidden: false },
  weight: 80,
  diet: {},
  listPostedDietsPage: vi.fn(),
  publishDiet: vi.fn(),
}));

vi.mock('../../../hooks/useSession', () => ({
  useSession: () => ({ session: { user: { id: 'me' } }, loading: false }),
}));
vi.mock('../../../hooks/useProfile', () => ({
  useProfile: () => ({ data: m.profile, isPending: false, isError: false }),
}));
vi.mock('../../../hooks/useTarget', () => ({
  useTarget: () => ({ data: m.target, isPending: false, isError: false }),
}));
vi.mock('../../../api/mealPlans', () => ({
  getPlanForWeek: () => Promise.resolve({ data: null, error: null }),
  listPlanItems: () => Promise.resolve({ data: [], error: null }),
}));
vi.mock('../../../api/foods', () => ({
  getFoodsByIds: () => Promise.resolve({ data: [], error: null }),
}));
vi.mock('../../../api/postedDiets', async (importOriginal) => {
  const original = await importOriginal<typeof import('../../../api/postedDiets')>();
  return {
    ...original,
    getPostedDiet: () => Promise.resolve({ data: m.diet, error: null }),
    listPostedDietItems: () => Promise.resolve({ data: [], error: null }),
    listPostedDietComments: () => Promise.resolve({ data: [], error: null }),
    getMyDietRating: () => Promise.resolve({ data: null, error: null }),
    findPublicProfileId: () => Promise.resolve({ data: null, error: null }),
    getLatestWeightKg: () =>
      Promise.resolve({ data: m.weight === null ? null : { kg: m.weight }, error: null }),
    listPostedDietsPage: m.listPostedDietsPage,
    listFollowedNames: () => Promise.resolve({ data: [], error: null }),
    publishDiet: m.publishDiet,
  };
});

function diet(over: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    id: 'd1',
    title: 'Lean week',
    description: null,
    for_sex: 'male',
    diet_type: 'veg',
    day_kcal: [2500, 2500, 2500, 2500, 2500, 2500, 2500],
    avg_protein_g: 100,
    avg_fat_g: 60,
    avg_carbs_g: 250,
    rating_count: 0,
    avg_rating: null,
    hidden: false,
    hidden_reason: null,
    created_at: '2026-12-01T00:00:00Z',
    updated_at: '2026-12-01T00:00:00Z',
    is_mine: false,
    author_name: 'Coach Ravi',
    author_role: 'trainer',
    author_role_verified: false,
    ...over,
  };
}

function wrap(ui: React.ReactNode, path = '/diets/d1') {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <ToastProvider>
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            <Route path="/diets" element={ui} />
            <Route path="/diets/:id" element={ui} />
          </Routes>
        </MemoryRouter>
      </ToastProvider>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  m.profile.safety_flags = [];
  m.target = { hidden: false };
  m.weight = 80;
  m.diet = diet();
  m.listPostedDietsPage.mockResolvedValue({ data: [diet()], error: null });
});

describe('flagged users', () => {
  it('see only the doctor message and the helpline on /diets, with no list or tabs', async () => {
    m.profile.safety_flags = ['medical'];
    wrap(<DietsHome />, '/diets');
    expect(await screen.findByText(DOCTOR_MESSAGE)).toBeInTheDocument();
    expect(screen.getByText(HELPLINE_MESSAGE)).toBeInTheDocument();
    expect(screen.queryByRole('tab')).toBeNull();
    expect(screen.queryByRole('list')).toBeNull();
    expect(m.listPostedDietsPage).not.toHaveBeenCalled();
  });

  it('see only the doctor message on a diet page', async () => {
    m.profile.safety_flags = ['eating_disorder'];
    wrap(<DietPage />);
    expect(await screen.findByText(DOCTOR_MESSAGE)).toBeInTheDocument();
    expect(screen.getByText(HELPLINE_MESSAGE)).toBeInTheDocument();
    expect(screen.queryByText('Lean week')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Copy to my plan' })).toBeNull();
  });
});

describe('DietPage', () => {
  it('shows the author role "not verified" and the not-reviewed text', async () => {
    wrap(<DietPage />);
    expect(await screen.findByText('Trainer · not verified')).toBeInTheDocument();
    expect(screen.getByText('Not reviewed by Physique Coach')).toBeInTheDocument();
    expect(
      screen.getByText('Plans from other users are not checked by us. Not medical advice.'),
    ).toBeInTheDocument();
  });

  it('enables Copy when the plan is inside the viewer limits', async () => {
    wrap(<DietPage />);
    const btn = await screen.findByRole('button', { name: 'Copy to my plan' });
    await waitFor(() => expect(btn).toBeEnabled());
  });

  it.each([
    ['below the floor', [1000, 2500, 2500, 2500, 2500, 2500, 2500]],
    ['over the deficit cap', [2000, 2500, 2500, 2500, 2500, 2500, 2500]],
    ['over the surplus cap', [3500, 2500, 2500, 2500, 2500, 2500, 2500]],
  ])('disables Copy with the out-of-range text when %s', async (_n, kcal) => {
    m.diet = diet({ day_kcal: kcal });
    wrap(<DietPage />);
    expect(await screen.findByText(POSTED_DIET_OUT_OF_RANGE)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Copy to my plan' })).toBeDisabled();
  });

  it('disables Copy with "Set your targets first." when there is no visible target', async () => {
    m.target = { hidden: true };
    wrap(<DietPage />);
    expect(await screen.findByText(POSTED_DIET_NO_TARGETS)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Copy to my plan' })).toBeDisabled();
  });

  it('disables Copy when there is no logged weight', async () => {
    m.weight = null;
    wrap(<DietPage />);
    expect(await screen.findByText(POSTED_DIET_NO_TARGETS)).toBeInTheDocument();
  });

  it('hides calorie numbers when the target is hidden', async () => {
    m.target = { hidden: true };
    wrap(<DietPage />);
    await screen.findByText('Lean week');
    expect(screen.queryByText(/kcal/)).toBeNull();
  });

  it('own diet has no rate control and shows Unpublish; hidden shows the review note', async () => {
    m.diet = diet({ is_mine: true, hidden: true });
    wrap(<DietPage />);
    expect(await screen.findByText('Hidden pending review.')).toBeInTheDocument();
    expect(screen.queryByRole('group', { name: 'Usefulness stars' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Unpublish' })).toBeInTheDocument();
  });

  it("someone else's diet has the rate control", async () => {
    wrap(<DietPage />);
    expect(await screen.findByRole('group', { name: 'Usefulness stars' })).toBeInTheDocument();
  });
});

describe('PublishDietSheet', () => {
  const row = (over: Partial<MealPlanItem>): MealPlanItem =>
    ({
      id: 'x',
      day_index: 0,
      meal: 'lunch',
      food_id: 'f1',
      user_food_id: null,
      recipe_id: null,
      grams: 100,
      ...over,
    }) as MealPlanItem;
  const rows = [0, 1, 2, 3, 4, 5, 6].map((d) => row({ day_index: d }));

  it('shows the BELOW_FLOOR message with the day number and the floor', async () => {
    const err = Object.assign(new Error('BELOW_FLOOR'), { details: '2' });
    m.publishDiet.mockResolvedValue({ data: null, error: err });
    render(
      <QueryClientProvider client={new QueryClient()}>
        <ToastProvider>
          <MemoryRouter>
            <PublishDietSheet
              open
              onClose={() => undefined}
              rows={rows}
              defaultDiet="veg"
              defaultSex="male"
            />
          </MemoryRouter>
        </ToastProvider>
      </QueryClientProvider>,
    );
    await userEvent.type(screen.getByLabelText('Title'), 'Lean week');
    await userEvent.click(screen.getByRole('button', { name: 'Publish' }));
    expect(
      await screen.findByText(
        "Day 3 is below the safe minimum of 1500 kcal. Plans below this can't be published.",
      ),
    ).toBeInTheDocument();
  });

  it('blocks publishing a plan that has your own foods', async () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <ToastProvider>
          <MemoryRouter>
            <PublishDietSheet
              open
              onClose={() => undefined}
              rows={[...rows, row({ food_id: null, user_food_id: 'u1' })]}
              defaultDiet="veg"
              defaultSex="female"
            />
          </MemoryRouter>
        </ToastProvider>
      </QueryClientProvider>,
    );
    expect(screen.getByText(OWN_FOODS_TEXT)).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText('Title'), 'Lean week');
    expect(screen.getByRole('button', { name: 'Publish' })).toBeDisabled();
  });
});
