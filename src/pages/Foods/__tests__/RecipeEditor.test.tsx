import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { SaveRecipeInput } from '../../../api/recipes';
import { ToastProvider } from '../../../components/Toast';
import type { FoodCandidate } from '../../../lib/foodSearch';
import { recipeNutrition } from '../../../lib/recipe';
import type { QtyChoice } from '../../Today/FoodQtyForm';
import { RecipeEditor } from '../RecipeEditor';

const api = vi.hoisted(() => ({
  saveRecipe: vi.fn(),
  listRecipeItems: vi.fn(),
}));
vi.mock('../../../api/recipes', () => ({
  saveRecipe: api.saveRecipe,
  listRecipeItems: api.listRecipeItems,
  listRecipes: vi.fn().mockResolvedValue({ data: [], error: null }),
  softDeleteRecipe: vi.fn(),
}));
vi.mock('../../../api/foods', () => ({
  getFoodsByIds: vi.fn().mockResolvedValue({ data: [], error: null }),
  getUserFoodsByIds: vi.fn().mockResolvedValue({ data: [], error: null }),
  softDeleteUserFood: vi.fn(),
}));
vi.mock('../../../api/foodLogs', () => ({ listRecentLogs: vi.fn() }));

const potato: FoodCandidate = {
  kind: 'food',
  id: 'potato',
  name: 'Potato',
  name_hi: null,
  per100: { kcal: 77, protein_g: 2, fat_g: 0.1, carbs_g: 17 },
  portions: [],
  verified: true,
};
const oil: FoodCandidate = {
  kind: 'food',
  id: 'oil',
  name: 'Mustard oil',
  name_hi: null,
  per100: { kcal: 884, protein_g: 0, fat_g: 100, carbs_g: 0 },
  portions: [{ unit: 'tbsp', grams: 13.5 }],
  verified: true,
};

const choice = (grams: number, qty = grams, unit = 'g'): QtyChoice => ({
  qty,
  unit,
  grams,
  kcal: 0,
  protein_g: 0,
  fat_g: 0,
  carbs_g: 0,
});

// The real FoodPicker needs search, favourites and more; here it only offers two fixed foods.
vi.mock('../../Today/AddFoodSheet', () => ({
  FoodPicker: ({
    initialQuery,
    onPick,
  }: {
    initialQuery?: string;
    onPick: (f: FoodCandidate, c: QtyChoice) => void;
  }) => (
    <div>
      <p>query: {initialQuery ?? ''}</p>
      <button onClick={() => onPick(potato, choice(200))}>Pick potato 200 g</button>
      <button onClick={() => onPick(oil, choice(27, 2, 'tbsp'))}>Pick oil 2 tbsp</button>
    </div>
  ),
}));

function renderEditor(hideKcal = false, onClose = vi.fn()) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <ToastProvider>
          <RecipeEditor
            recipe={null}
            dietType="veg"
            userId="u1"
            hideKcal={hideKcal}
            onClose={onClose}
          />
        </ToastProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return onClose;
}

const saveBtn = () => screen.getByRole('button', { name: 'Save recipe' });

async function addPotato(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole('button', { name: '+ Add ingredient' }));
  await user.click(screen.getByRole('button', { name: 'Pick potato 200 g' }));
}

beforeEach(() => {
  window.sessionStorage.clear();
  api.saveRecipe.mockReset();
  api.saveRecipe.mockResolvedValue({ error: null });
});

describe('RecipeEditor', () => {
  it('keeps Save disabled until name, an ingredient and the oil answer are all there', async () => {
    const user = userEvent.setup();
    renderEditor();
    expect(saveBtn()).toBeDisabled();
    await user.type(screen.getByLabelText('Name'), 'Aloo');
    expect(saveBtn()).toBeDisabled();
    await addPotato(user);
    expect(saveBtn()).toBeDisabled();
    expect(
      screen.getByText('Oil and ghee change calories a lot, so we always ask.'),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'No oil' }));
    expect(saveBtn()).toBeEnabled();
  });

  it('a name of only spaces does not count', async () => {
    const user = userEvent.setup();
    renderEditor();
    await user.type(screen.getByLabelText('Name'), '   ');
    await addPotato(user);
    await user.click(screen.getByRole('button', { name: 'No oil' }));
    expect(saveBtn()).toBeDisabled();
  });

  it('summary matches recipeNutrition for the fixture (potato 200 g + oil 2 tbsp, 2 servings)', async () => {
    const user = userEvent.setup();
    renderEditor();
    await addPotato(user);
    await user.click(screen.getByRole('button', { name: 'Yes, add it' }));
    expect(screen.getByText('query: oil')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Pick oil 2 tbsp' }));

    const expected = recipeNutrition({
      items: [
        { grams: 200, per100: { kcal: 77, protein: 2, fat: 0.1, carbs: 17, fiber: 0 } },
        { grams: 27, per100: { kcal: 884, protein: 0, fat: 100, carbs: 0, fiber: 0 } },
      ],
      servings: 2,
      cookedWeightG: null,
    });
    expect(expected.total.kcal).toBe(393);
    const card = screen.getByRole('region', { name: 'Recipe summary' });
    expect(within(card).getByText(`${expected.total.kcal} kcal`)).toBeInTheDocument();
    expect(within(card).getByText(`${expected.perServing.kcal} kcal ·`)).toBeInTheDocument();
    expect(card).toHaveTextContent(`Per 100 g: ${expected.per100g.kcal} kcal`);
    // The oil ingredient answers the oil question by itself.
    expect(screen.getByText('Oil or ghee is in your ingredients.')).toBeInTheDocument();
  });

  it('hides every kcal number when the user must not see calories', async () => {
    const user = userEvent.setup();
    renderEditor(true);
    await addPotato(user);
    await user.click(screen.getByRole('button', { name: 'No oil' }));
    expect(document.body.textContent).not.toMatch(/kcal/i);
    expect(screen.getByRole('region', { name: 'Recipe summary' })).toHaveTextContent('Per serving');
  });

  it('saves through save_recipe with oil_answered and a serving portion', async () => {
    const user = userEvent.setup();
    const onClose = renderEditor();
    await user.type(screen.getByLabelText('Name'), 'Aloo gobi');
    await addPotato(user);
    await user.click(screen.getByRole('button', { name: 'No oil' }));
    await user.click(saveBtn());
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(api.saveRecipe).toHaveBeenCalledTimes(1);
    const input = api.saveRecipe.mock.calls[0]?.[0] as SaveRecipeInput;
    expect(input.recipe).toMatchObject({
      name: 'Aloo gobi',
      servings: 2,
      cooked_weight_g: null,
      oil_answered: true,
    });
    expect(input.items).toHaveLength(1);
    expect(input.items[0]).toMatchObject({ food_id: 'potato', user_food_id: null, grams: 200 });
    expect(input.food.portions).toEqual([{ unit: 'serving', grams: 100 }]);
    expect(input.food.kcal_100g).toBeCloseTo(77, 5);
  });

  it('removing an ingredient takes it out of the list', async () => {
    const user = userEvent.setup();
    renderEditor();
    await addPotato(user);
    await user.click(screen.getByRole('button', { name: 'Remove Potato' }));
    expect(screen.queryByText('Potato')).not.toBeInTheDocument();
  });
});
