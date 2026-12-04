import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { MealPlanItem } from '../../../api/mealPlans';
import { ToastProvider } from '../../../components/Toast';
import { addDays, localToday, weekStartMonday } from '../../../lib/dates';
import { DOCTOR_MESSAGE, HELPLINE_MESSAGE } from '../../../lib/safety';

const tz = 'Asia/Kolkata';
const weekStart = weekStartMonday(localToday(tz));

interface Fixture {
  profile: { timezone: string; diet_type: string; safety_flags: string[] };
  target: {
    kcal: number | null;
    protein_g: number | null;
    fat_g: number | null;
    carbs_g: number | null;
    hidden: boolean;
  } | null;
  rows: unknown[];
  planRow: unknown;
  addFoodLogs: ReturnType<typeof vi.fn>;
  updatePlanItem: ReturnType<typeof vi.fn>;
  savePlan: ReturnType<typeof vi.fn>;
}

const m = vi.hoisted((): Fixture => ({
  profile: { timezone: 'Asia/Kolkata', diet_type: 'veg', safety_flags: [] },
  target: { kcal: 2000, protein_g: 120, fat_g: 60, carbs_g: 250, hidden: false },
  rows: [],
  planRow: null,
  addFoodLogs: vi.fn(),
  updatePlanItem: vi.fn(),
  savePlan: vi.fn(),
}));

vi.mock('../../../hooks/useSession', () => ({
  useSession: () => ({ session: { user: { id: 'u' } } }),
}));
vi.mock('../../../hooks/useProfile', () => ({
  useProfile: () => ({ data: m.profile, isPending: false, isError: false }),
}));
vi.mock('../../../hooks/useTarget', () => ({
  useTarget: () => ({ data: m.target, isPending: false, isError: false }),
}));
vi.mock('../../../api/foodLogs', () => ({ addFoodLogs: m.addFoodLogs }));
vi.mock('../../../api/recipes', () => ({
  listRecipes: () => Promise.resolve({ data: [], error: null }),
}));
vi.mock('../../../api/foods', () => {
  const uf = (id: string, name: string, kcal: number, p: number, portions: unknown) => ({
    id,
    name,
    kcal_100g: kcal,
    protein_100g: p,
    fat_100g: 5,
    carbs_100g: 40,
    portions,
    recipe_id: null,
  });
  return {
    getFoodsByIds: () => Promise.resolve({ data: [], error: null }),
    listUserFoods: () =>
      Promise.resolve({
        data: [
          uf('uf-roti', 'Roti', 300, 9, [{ unit: 'roti', grams: 40 }]),
          uf('uf-poha', 'Poha', 300, 8, [{ unit: 'katori', grams: 40 }]),
          uf('uf-dal', 'Dal', 100, 7, [{ unit: 'katori', grams: 150 }]),
        ],
        error: null,
      }),
  };
});
vi.mock('../../../api/mealPlans', () => ({
  getPlanForWeek: () => Promise.resolve({ data: m.planRow, error: null }),
  listPlanItems: () => Promise.resolve({ data: m.rows, error: null }),
  listLogsSince: () =>
    Promise.resolve({
      data: [
        '2026-12-01',
        '2026-12-02',
        '2026-12-03',
        '2026-12-04',
        '2026-12-05',
        '2026-12-06',
        '2026-12-07',
      ].flatMap((date) => [
        { date, meal: 'breakfast', kcal: 400, food_id: null, user_food_id: 'uf-roti' },
        { date, meal: 'lunch', kcal: 600, food_id: null, user_food_id: 'uf-dal' },
        { date, meal: 'snacks', kcal: 200, food_id: null, user_food_id: 'uf-poha' },
        { date, meal: 'dinner', kcal: 600, food_id: null, user_food_id: 'uf-dal' },
      ]),
      error: null,
    }),
  listAllRecipeItems: () => Promise.resolve({ data: [], error: null }),
  savePlan: m.savePlan,
  updatePlanItem: m.updatePlanItem,
}));

import Plan from '../Plan';
import GroceryList from '../GroceryList';

const item = (
  id: string,
  day: number,
  meal: string,
  ufId: string,
  name: string,
  qty: number,
  unit: string,
  grams: number,
  kcal: number,
  protein: number,
): MealPlanItem => ({
  id,
  user_id: 'u',
  plan_id: 'plan-1',
  day_index: day,
  meal,
  food_id: null,
  user_food_id: ufId,
  recipe_id: null,
  name_snapshot: name,
  qty,
  unit,
  grams,
  kcal,
  protein_g: protein,
  fat_g: 5,
  carbs_g: 40,
  created_at: '',
  updated_at: '',
  deleted_at: null,
});

function seedPlan() {
  m.planRow = {
    id: 'plan-1',
    user_id: 'u',
    week_start: weekStart,
    target_kcal: 2000,
    target_protein_g: 120,
    target_fat_g: 60,
    target_carbs_g: 250,
    diet_type: 'veg',
  };
  m.rows = [
    item('i-roti-0', 0, 'breakfast', 'uf-roti', 'Roti', 3, 'roti', 120, 360, 10.8),
    item('i-dal-0', 0, 'lunch', 'uf-dal', 'Dal', 2, 'katori', 300, 300, 21),
    item('i-dal-2', 2, 'dinner', 'uf-dal', 'Dal', 4, 'katori', 600, 600, 42),
    item('i-roti-2', 2, 'breakfast', 'uf-roti', 'Roti', 3, 'roti', 120, 360, 10.8),
  ];
}

function renderAt(ui: React.ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <ToastProvider>
        <MemoryRouter>{ui}</MemoryRouter>
      </ToastProvider>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  m.profile = { timezone: tz, diet_type: 'veg', safety_flags: [] };
  m.target = { kcal: 2000, protein_g: 120, fat_g: 60, carbs_g: 250, hidden: false };
  m.rows = [];
  m.planRow = null;
  m.addFoodLogs.mockReset().mockResolvedValue({ error: null });
  m.updatePlanItem.mockReset().mockResolvedValue({ error: null });
  m.savePlan.mockReset().mockResolvedValue({ error: null });
});

describe('Plan screen', () => {
  it('flagged profile: doctor message and helpline only, no Make plan button', async () => {
    m.profile = { timezone: tz, diet_type: 'veg', safety_flags: ['medical'] };
    renderAt(<Plan />);
    expect(await screen.findByText(DOCTOR_MESSAGE)).toBeInTheDocument();
    expect(screen.getByText(HELPLINE_MESSAGE)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /make/i })).toBeNull();
    expect(screen.queryByRole('tablist')).toBeNull();
  });

  it('hidden target: asks to set targets first and links to Settings', async () => {
    m.target = { kcal: null, protein_g: null, fat_g: null, carbs_g: null, hidden: true };
    renderAt(<Plan />);
    expect(
      await screen.findByText('Set your targets first to get a suggested plan.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Go to Settings' })).toHaveAttribute(
      'href',
      '/settings',
    );
    expect(screen.queryByRole('button', { name: /make/i })).toBeNull();
  });

  it('missing target: same disabled state', async () => {
    m.target = null;
    renderAt(<Plan />);
    expect(
      await screen.findByText('Set your targets first to get a suggested plan.'),
    ).toBeInTheDocument();
  });

  it('no plan yet: shows the copy and the Make button', async () => {
    renderAt(<Plan />);
    expect(
      await screen.findByRole('button', { name: "Make this week's plan" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        'A suggested day built from foods you eat. Swap anything. Not medical advice.',
      ),
    ).toBeInTheDocument();
  });

  it('making a plan saves 7 days of items with client ids', async () => {
    const user = userEvent.setup();
    renderAt(<Plan />);
    await user.click(await screen.findByRole('button', { name: "Make this week's plan" }));
    await waitFor(() => expect(m.savePlan).toHaveBeenCalledTimes(1));
    const arg = m.savePlan.mock.calls[0]?.[0] as {
      plan: { id: string; week_start: string; diet_type: string };
      items: { id: string; plan_id: string; day_index: number }[];
      replaceId: string | null;
    };
    expect(arg.plan.week_start).toBe(weekStart);
    expect(arg.plan.diet_type).toBe('veg');
    expect(arg.replaceId).toBeNull();
    expect(new Set(arg.items.map((i) => i.day_index))).toEqual(new Set([0, 1, 2, 3, 4, 5, 6]));
    expect(arg.items.every((i) => i.plan_id === arg.plan.id && i.id.length > 0)).toBe(true);
  });

  it('renders 7 day tabs and the day total', async () => {
    seedPlan();
    renderAt(<Plan />);
    expect(await screen.findAllByRole('tab')).toHaveLength(7);
    expect(screen.getByRole('tab', { name: 'Mon' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Sun' })).toBeInTheDocument();
    expect(screen.getByText(/of 2000 kcal/)).toBeInTheDocument();
  });

  it('swap replaces the item', async () => {
    seedPlan();
    m.updatePlanItem.mockImplementation((id: string, patch: Partial<MealPlanItem>) => {
      m.rows = m.rows.map((r) =>
        (r as MealPlanItem).id === id ? { ...(r as MealPlanItem), ...patch } : r,
      );
      return Promise.resolve({ error: null });
    });
    const user = userEvent.setup();
    renderAt(<Plan />);
    await user.click(await screen.findByRole('tab', { name: 'Mon' }));
    await user.click(await screen.findByRole('button', { name: 'Swap Roti' }));
    await user.click(await screen.findByRole('button', { name: 'Use Poha' }));
    await waitFor(() => expect(m.updatePlanItem).toHaveBeenCalledTimes(1));
    expect(m.updatePlanItem.mock.calls[0]?.[0]).toBe('i-roti-0');
    expect(m.updatePlanItem.mock.calls[0]?.[1]).toMatchObject({
      name_snapshot: 'Poha',
      user_food_id: 'uf-poha',
      food_id: null,
      recipe_id: null,
      meal: 'breakfast',
    });
    expect(await screen.findByRole('button', { name: 'Swap Poha' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Swap Roti' })).toBeNull();
  });

  it('shows the empty swap text when no close swap exists', async () => {
    seedPlan();
    m.rows = [item('i-x', 0, 'lunch', 'uf-dal', 'Dal', 2, 'katori', 300, 300, 21)];
    const user = userEvent.setup();
    renderAt(<Plan />);
    await user.click(await screen.findByRole('tab', { name: 'Mon' }));
    await user.click(await screen.findByRole('button', { name: 'Swap Dal' }));
    expect(await screen.findByText('No close swap found among your foods.')).toBeInTheDocument();
  });

  it('Log this inserts a food log for week_start + day_index; nothing is logged before the tap', async () => {
    seedPlan();
    const user = userEvent.setup();
    renderAt(<Plan />);
    await user.click(await screen.findByRole('tab', { name: 'Wed' }));
    expect(m.addFoodLogs).not.toHaveBeenCalled();
    await user.click(await screen.findByRole('button', { name: 'Log Dal' }));
    await waitFor(() => expect(m.addFoodLogs).toHaveBeenCalledTimes(1));
    const rows = m.addFoodLogs.mock.calls[0]?.[0] as {
      date: string;
      meal: string;
      user_food_id: string;
      grams: number;
      kcal: number;
    }[];
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      date: addDays(weekStart, 2),
      meal: 'dinner',
      user_food_id: 'uf-dal',
      grams: 600,
      kcal: 600,
    });
  });

  it('Log this meal logs every item of that meal', async () => {
    seedPlan();
    const user = userEvent.setup();
    renderAt(<Plan />);
    await user.click(await screen.findByRole('tab', { name: 'Mon' }));
    const region = await screen.findByRole('region', { name: 'Lunch' });
    await user.click(within(region).getByRole('button', { name: 'Log all Lunch' }));
    await waitFor(() => expect(m.addFoodLogs).toHaveBeenCalledTimes(1));
    expect((m.addFoodLogs.mock.calls[0]?.[0] as unknown[]).length).toBe(1);
  });
});

describe('Grocery list', () => {
  it('copies plain text lines "Name — N g"', async () => {
    seedPlan();
    const user = userEvent.setup();
    renderAt(<GroceryList />);
    expect(await screen.findByText('Dal — 900 g')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Copy list' }));
    expect(await navigator.clipboard.readText()).toBe('Dal — 900 g\nRoti — 240 g');
  });

  it('ticks stay in component state', async () => {
    seedPlan();
    const user = userEvent.setup();
    renderAt(<GroceryList />);
    const box = await screen.findByRole('checkbox', { name: /Dal/ });
    expect(box).not.toBeChecked();
    await user.click(box);
    expect(box).toBeChecked();
  });
});
