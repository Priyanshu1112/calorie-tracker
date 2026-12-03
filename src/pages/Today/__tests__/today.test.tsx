import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Profile } from '../../../api/profiles';
import type { Target } from '../../../api/targets';
import { ToastProvider } from '../../../components/Toast';
import Today from '../Today';

const api = vi.hoisted(() => ({
  getProfile: vi.fn(),
  currentTarget: vi.fn(),
  listFoodLogs: vi.fn(),
  getDayStatus: vi.fn(),
  setDayComplete: vi.fn(),
  listTemplates: vi.fn(),
  listAllTemplateItems: vi.fn(),
  searchFoods: vi.fn(),
  searchUserFoods: vi.fn(),
}));

vi.mock('../../../hooks/useSession', () => ({
  useSession: () => ({ session: { user: { id: 'u1' } }, loading: false }),
}));
vi.mock('../../../api/profiles', () => ({
  getProfile: api.getProfile,
  touchActive: vi.fn().mockResolvedValue({ error: null }),
}));
vi.mock('../../../api/targets', () => ({ currentTarget: api.currentTarget }));
vi.mock('../../../api/foodLogs', () => ({
  listFoodLogs: api.listFoodLogs,
  addFoodLog: vi.fn().mockResolvedValue({ error: null }),
  updateFoodLog: vi.fn().mockResolvedValue({ error: null }),
  softDeleteFoodLog: vi.fn().mockResolvedValue({ error: null }),
  addFoodLogs: vi.fn().mockResolvedValue({ error: null }),
  getDayStatus: api.getDayStatus,
  setDayComplete: api.setDayComplete,
}));
vi.mock('../../../api/templates', () => ({
  listTemplates: api.listTemplates,
  listAllTemplateItems: api.listAllTemplateItems,
  listTemplateItems: vi.fn().mockResolvedValue({ data: [], error: null }),
  addTemplate: vi.fn(),
  addTemplateItems: vi.fn(),
  softDeleteTemplate: vi.fn(),
  softDeleteTemplateItem: vi.fn(),
}));
vi.mock('../../../api/foods', () => ({
  searchFoods: api.searchFoods,
  searchUserFoods: api.searchUserFoods,
  getFoodsByIds: vi.fn().mockResolvedValue({ data: [], error: null }),
  getUserFoodsByIds: vi.fn().mockResolvedValue({ data: [], error: null }),
}));

const profile = (over: Partial<Profile> = {}): Profile => ({
  user_id: 'u1',
  dob: '1998-01-01',
  sex: 'female',
  height_cm: 165,
  activity: 'moderate',
  goal: 'maintain',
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

const logRow = {
  id: 'l1',
  user_id: 'u1',
  date: '2026-06-01',
  meal: 'lunch',
  food_id: 'f1',
  user_food_id: null,
  quick_kcal: null,
  name_snapshot: 'Dal',
  qty: 1,
  unit: 'katori',
  grams: 150,
  kcal: 132,
  protein_g: 7,
  fat_g: 3,
  carbs_g: 18,
  unverified: true,
  created_at: '2026-06-01T10:00:00Z',
  updated_at: '2026-06-01T10:00:00Z',
  deleted_at: null,
};

const dal = {
  id: 'f1',
  name: 'Dal tadka',
  name_hi: null,
  kcal_100g: 88,
  protein_100g: 5,
  fat_100g: 2,
  carbs_100g: 12,
  fiber_100g: null,
  portions: [{ unit: 'katori', grams: 150 }],
  diet_tags: ['veg'],
  source: 'test',
  source_type: 'curated',
  verified: true,
  usda_fdc_id: null,
  created_at: '',
  search: null,
};

function renderToday() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <ToastProvider>
        <MemoryRouter>
          <Today />
        </MemoryRouter>
      </ToastProvider>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  for (const m of Object.values(api)) m.mockReset();
  api.listFoodLogs.mockResolvedValue({ data: [logRow], error: null });
  api.getDayStatus.mockResolvedValue({ data: null, error: null });
  api.setDayComplete.mockResolvedValue({ error: null });
  api.listTemplates.mockResolvedValue({ data: [], error: null });
  api.listAllTemplateItems.mockResolvedValue({ data: [], error: null });
  api.searchFoods.mockResolvedValue({ data: [dal], error: null });
  api.searchUserFoods.mockResolvedValue({ data: [], error: null });
});

describe('Today: calorie numbers', () => {
  it('shows calorie numbers for a user without a safety flag', async () => {
    api.getProfile.mockResolvedValue({ data: profile(), error: null });
    api.currentTarget.mockResolvedValue({ data: null, error: null });
    renderToday();
    const eaten = await screen.findByLabelText('kcal eaten');
    await waitFor(() => expect(eaten).toHaveTextContent('132'));
    expect(screen.getByRole('region', { name: 'Lunch' })).toHaveTextContent('132 kcal');
  });

  it('hides every calorie number when the target is hidden', async () => {
    api.getProfile.mockResolvedValue({ data: profile(), error: null });
    api.currentTarget.mockResolvedValue({
      data: target({ hidden: true, kcal: null, protein_g: null, fat_g: null, carbs_g: null }),
      error: null,
    });
    const user = userEvent.setup();
    renderToday();
    await waitFor(() => expect(screen.getByTestId('logged-summary')).toHaveTextContent('1 food logged'));
    expect(screen.getByTestId('macro-summary')).toHaveTextContent('Protein 7 g');
    expect(screen.getByText('Dal')).toBeInTheDocument();
    expect(document.body).not.toHaveTextContent(/kcal|calori/i);
    expect(screen.queryByLabelText('kcal eaten')).toBeNull();
    // No meal menu offers "Quick add calories" while a food can still be saved as a template.
    expect(screen.queryByRole('button', { name: 'Breakfast options' })).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Lunch options' }));
    expect(screen.queryByRole('button', { name: 'Quick add calories' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Save as template' })).toBeInTheDocument();
  });

  it('hides calorie numbers for a safety-flagged profile even if a target row exists', async () => {
    api.getProfile.mockResolvedValue({
      data: profile({ safety_flags: ['eating_disorder'] }),
      error: null,
    });
    api.currentTarget.mockResolvedValue({ data: target(), error: null });
    renderToday();
    expect(await screen.findByTestId('logged-summary')).toBeInTheDocument();
    expect(screen.queryByRole('img', { name: /kcal left/ })).toBeNull();
    expect(document.body).not.toHaveTextContent(/kcal|calori/i);
  });

  it('hides kcal in food search and the quantity form when flagged', async () => {
    api.getProfile.mockResolvedValue({
      data: profile({ safety_flags: ['eating_disorder'] }),
      error: null,
    });
    api.currentTarget.mockResolvedValue({ data: null, error: null });
    const user = userEvent.setup();
    renderToday();
    await screen.findByTestId('logged-summary');
    await user.click(screen.getByRole('button', { name: '+ Add to Lunch' }));
    await user.type(screen.getByLabelText('Search food'), 'dal');
    const results = await screen.findByRole('list', { name: 'Search results' });
    await waitFor(() => expect(within(results).getByText(/Dal tadka/)).toBeInTheDocument());
    expect(document.body).not.toHaveTextContent(/kcal/i);
    await user.click(within(results).getByRole('button', { name: /Dal tadka/ }));
    expect(screen.getByRole('button', { name: 'Add' })).toBeInTheDocument();
    expect(document.body).not.toHaveTextContent(/kcal/i);
  });
});

describe('Today: day complete', () => {
  it('saves the switch', async () => {
    api.getProfile.mockResolvedValue({ data: profile(), error: null });
    api.currentTarget.mockResolvedValue({ data: null, error: null });
    const user = userEvent.setup();
    renderToday();
    const sw = await screen.findByRole('switch', { name: 'Day complete' });
    await waitFor(() => expect(sw).toBeEnabled());
    expect(sw).not.toBeChecked();
    await user.click(sw);
    await waitFor(() => expect(api.setDayComplete).toHaveBeenCalledWith(expect.any(String), true));
  });
});
