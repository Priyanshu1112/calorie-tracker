import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { CommunityDish } from '../../../api/community';
import type { Profile } from '../../../api/profiles';
import type { Recipe } from '../../../api/recipes';
import { ToastProvider } from '../../../components/Toast';
import { ShareRecipeSheet } from '../../Foods/ShareRecipeSheet';
import { FoodPicker } from '../../Today/AddFoodSheet';
import CommunityDishPage from '../CommunityDish';

const api = vi.hoisted(() => ({
  shareRecipe: vi.fn(),
  getMyPublicProfile: vi.fn(),
  findDishByNormalizedName: vi.fn(),
  saveDisplayName: vi.fn(),
  getCommunityDish: vi.fn(),
  listCommunityDishItems: vi.fn(),
  listCommentsPage: vi.fn(),
  getMyRating: vi.fn(),
  searchCommunityDishes: vi.fn(),
  getProfile: vi.fn(),
  currentTarget: vi.fn(),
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
vi.mock('../../../api/foodLogs', () => ({ listRecentLogs: vi.fn() }));
vi.mock('../../../api/templates', () => ({
  listTemplates: vi.fn().mockResolvedValue({ data: [], error: null }),
  listAllTemplateItems: vi.fn().mockResolvedValue({ data: [], error: null }),
}));
vi.mock('../../../api/foods', () => ({
  searchFoods: api.searchFoods,
  searchUserFoods: api.searchUserFoods,
  getFoodsByIds: vi.fn().mockResolvedValue({ data: [], error: null }),
  getUserFoodsByIds: vi.fn().mockResolvedValue({ data: [], error: null }),
}));
vi.mock('../../../api/community', async (importOriginal) => {
  const original = await importOriginal<typeof import('../../../api/community')>();
  return {
    ...original,
    shareRecipe: api.shareRecipe,
    getMyPublicProfile: api.getMyPublicProfile,
    findDishByNormalizedName: api.findDishByNormalizedName,
    saveDisplayName: api.saveDisplayName,
    getCommunityDish: api.getCommunityDish,
    listCommunityDishItems: api.listCommunityDishItems,
    listCommentsPage: api.listCommentsPage,
    getMyRating: api.getMyRating,
    searchCommunityDishes: api.searchCommunityDishes,
  };
});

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

const target = {
  id: 't',
  user_id: 'u1',
  date_from: '2020-01-01',
  kcal: 2000,
  protein_g: 120,
  fat_g: 60,
  carbs_g: 250,
  hidden: false,
  source: 'formula',
};

const dish = (over: Partial<CommunityDish> = {}): CommunityDish => ({
  id: 'd1',
  show_author: false,
  name: 'Poha test',
  normalized_name: 'poha test',
  ingredients_hash: 'h',
  servings: 2,
  cooked_weight_g: null,
  kcal_100g: 130,
  protein_100g: 3,
  fat_100g: 2,
  carbs_100g: 25,
  fiber_100g: 1,
  diet_tags: ['veg'],
  used_count: 0,
  rating_sum: 0,
  rating_count: 0,
  hidden: false,
  hidden_reason: null,
  created_at: '2026-12-01T00:00:00Z',
  updated_at: '2026-12-01T00:00:00Z',
  is_mine: false,
  author_label: null,
  avg_accuracy: null,
  ...over,
});

const recipe = {
  id: 'r1',
  user_id: 'u1',
  name: 'Poha test',
  servings: 2,
  cooked_weight_g: null,
  oil_answered: true,
  user_food_id: 'uf1',
} as Recipe;

function wrap(ui: ReactNode, path = '/') {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <ToastProvider>
        <MemoryRouter initialEntries={[path]}>{ui}</MemoryRouter>
      </ToastProvider>
    </QueryClientProvider>,
  );
}

function renderDish(d: CommunityDish, flagged = false) {
  api.getProfile.mockResolvedValue({
    data: profile({ safety_flags: flagged ? ['eating_disorder'] : [] }),
    error: null,
  });
  api.currentTarget.mockResolvedValue({ data: target, error: null });
  api.getCommunityDish.mockResolvedValue({ data: d, error: null });
  return wrap(
    <Routes>
      <Route path="/community/:id" element={<CommunityDishPage />} />
    </Routes>,
    `/community/${d.id}`,
  );
}

beforeEach(() => {
  for (const f of Object.values(api)) f.mockReset();
  api.getMyPublicProfile.mockResolvedValue({ data: null, error: null });
  api.findDishByNormalizedName.mockResolvedValue({ data: { id: 'dup1' }, error: null });
  api.listCommunityDishItems.mockResolvedValue({
    data: [
      { id: 'i1', dish_id: 'd1', food_id: 'f', name_snapshot: 'Poha (flattened rice)', grams: 100 },
      { id: 'i2', dish_id: 'd1', food_id: 'g', name_snapshot: 'Onion', grams: 50 },
    ],
    error: null,
  });
  api.listCommentsPage.mockResolvedValue({ data: [], error: null });
  api.getMyRating.mockResolvedValue({ data: null, error: null });
  api.searchCommunityDishes.mockResolvedValue({ data: [], error: null });
  api.searchUserFoods.mockResolvedValue({ data: [], error: null });
  api.searchFoods.mockResolvedValue({ data: [], error: null });
});

describe('ShareRecipeSheet', () => {
  it('defaults to sharing anonymously', async () => {
    wrap(<ShareRecipeSheet recipe={recipe} onClose={vi.fn()} />);
    expect(screen.getByRole('radio', { name: 'Share anonymously' })).toBeChecked();
    expect(screen.getByRole('radio', { name: /Show my display name/ })).not.toBeChecked();
    expect(screen.getByText(/become anonymous/)).toBeInTheDocument();
    api.shareRecipe.mockResolvedValue({ data: 'd1', error: null });
    await userEvent.setup().click(await screen.findByRole('button', { name: 'Share recipe' }));
    await waitFor(() => expect(api.shareRecipe).toHaveBeenCalledWith('r1', false));
  });

  it('asks for a display name before sharing under a name', async () => {
    api.shareRecipe.mockResolvedValue({ data: 'd1', error: null });
    api.saveDisplayName.mockResolvedValue({ data: {}, error: null });
    const user = userEvent.setup();
    wrap(<ShareRecipeSheet recipe={recipe} onClose={vi.fn()} />);
    await user.click(screen.getByRole('radio', { name: /Show my display name/ }));
    await user.click(await screen.findByRole('button', { name: 'Share recipe' }));
    expect(api.shareRecipe).not.toHaveBeenCalled();
    const save = screen.getByRole('button', { name: 'Save name' });
    expect(save).toBeDisabled();
    await user.type(screen.getByRole('textbox', { name: 'Display name' }), 'ab');
    expect(save).toBeDisabled();
    await user.type(screen.getByRole('textbox', { name: 'Display name' }), 'c');
    await user.click(save);
    await waitFor(() => expect(api.saveDisplayName).toHaveBeenCalledWith('abc'));
    await waitFor(() => expect(api.shareRecipe).toHaveBeenCalledWith('r1', true));
  });

  const messages: [string, string][] = [
    ['CUSTOM_FOOD', 'Replace your own custom foods with foods from the list to share this recipe.'],
    ['DUPLICATE', 'This dish is already shared.'],
    ['RATE_LIMIT', 'You can share 5 recipes a day.'],
    ['BLOCKED_WORD', 'Please change the name.'],
    ['BANNED', 'Posting is turned off for your account.'],
    ['ENERGY_CHECK', 'The numbers for this recipe look wrong. Check the ingredient amounts.'],
  ];
  it.each(messages)('shows the message for %s', async (code, text) => {
    api.shareRecipe.mockResolvedValue({ data: null, error: { message: code } });
    const user = userEvent.setup();
    wrap(<ShareRecipeSheet recipe={recipe} onClose={vi.fn()} />);
    await user.click(await screen.findByRole('button', { name: 'Share recipe' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(text);
    if (code === 'DUPLICATE') {
      expect(await screen.findByRole('link', { name: 'Open it' })).toHaveAttribute(
        'href',
        '/community/dup1',
      );
    }
  });
});

describe('dish page', () => {
  it('labels an anonymous dish and shows kcal for a normal user', async () => {
    const { container } = renderDish(dish({ used_count: 0 }));
    expect(await screen.findByText('Community · anonymous · used by 0')).toBeInTheDocument();
    expect(screen.getByText('Estimated from ingredients')).toBeInTheDocument();
    expect(screen.getByText('Not enough ratings yet')).toBeInTheDocument();
    expect(screen.getByText('Not medical advice.')).toBeInTheDocument();
    expect(screen.queryByLabelText('Verified')).not.toBeInTheDocument();
    await waitFor(() => expect(container).toHaveTextContent(/kcal/));
  });

  it('labels a named dish with its author', async () => {
    renderDish(dish({ show_author: true, author_label: 'ChefAsha', used_count: 4 }));
    expect(await screen.findByText('Community · by ChefAsha · used by 4')).toBeInTheDocument();
  });

  it('flagged user: the whole page has no kcal', async () => {
    const { container } = renderDish(dish(), true);
    await screen.findByText('Community · anonymous · used by 0');
    await screen.findByText('Poha (flattened rice)');
    expect(container).not.toHaveTextContent(/kcal/i);
    expect(container).toHaveTextContent('Per 100 g');
  });

  it('own dish: no rate control, no report button', async () => {
    renderDish(dish({ is_mine: true }));
    await screen.findByText('Community · anonymous · used by 0');
    expect(screen.queryByRole('region', { name: 'Rate accuracy' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Report this dish' })).not.toBeInTheDocument();
  });

  it('other dish: rate control and report are there', async () => {
    renderDish(dish());
    const rate = await screen.findByRole('region', { name: 'Rate accuracy' });
    expect(within(rate).getByText('How close are these numbers to the real dish?')).toBeVisible();
    expect(within(rate).getAllByRole('button')).toHaveLength(5);
    expect(screen.getByRole('button', { name: 'Report this dish' })).toBeInTheDocument();
  });

  it('own hidden dish shows the banner', async () => {
    renderDish(dish({ is_mine: true, hidden: true }));
    expect(await screen.findByText('Hidden pending review.')).toBeInTheDocument();
  });
});

describe('search section', () => {
  const curated = {
    id: 'f1',
    name: 'Poha curated',
    name_hi: null,
    kcal_100g: 110,
    protein_100g: 2,
    fat_100g: 1,
    carbs_100g: 20,
    fiber_100g: null,
    portions: [],
    diet_tags: ['veg'],
    source: 'test',
    source_type: 'curated',
    verified: true,
    usda_fdc_id: null,
    created_at: '',
    search: null,
  };

  async function search(hideKcal: boolean) {
    api.searchFoods.mockResolvedValue({ data: [curated], error: null });
    api.searchCommunityDishes.mockResolvedValue({
      data: [dish({ show_author: true, author_label: 'ChefAsha', used_count: 2 })],
      error: null,
    });
    wrap(<FoodPicker dietType="veg" userId="u1" hideKcal={hideKcal} community onPick={vi.fn()} />);
    await userEvent.setup().type(screen.getByLabelText('Search food'), 'poha');
    return screen.findByRole('list', { name: 'Community results' });
  }

  it('renders the Community section below curated results, never ticked', async () => {
    const community = await search(false);
    const curatedList = await screen.findByRole('list', { name: 'Search results' });
    expect(
      curatedList.compareDocumentPosition(community) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(within(community).getByText('Community · by ChefAsha · used by 2')).toBeInTheDocument();
    expect(within(community).getByText(/Estimated from ingredients/)).toBeInTheDocument();
    expect(within(community).getByText(/Not enough ratings yet/)).toBeInTheDocument();
    expect(within(community).queryByLabelText('Verified')).not.toBeInTheDocument();
    expect(within(community).getByText('130 kcal/100 g')).toBeInTheDocument();
  });

  it('flagged user: no kcal on the community row', async () => {
    const community = await search(true);
    expect(community).not.toHaveTextContent(/kcal/i);
  });
});
