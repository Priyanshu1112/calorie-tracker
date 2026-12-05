import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '../../../components/Toast';
import { CustomFoodForm } from '../CustomFoodForm';

const api = vi.hoisted(() => ({ addUserFood: vi.fn() }));
vi.mock('../../../api/foods', () => ({
  addUserFood: api.addUserFood,
  listUserFoods: vi.fn().mockResolvedValue({ data: [], error: null }),
  softDeleteUserFood: vi.fn(),
}));

function renderForm(onDone = vi.fn()) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <ToastProvider>
          <CustomFoodForm onDone={onDone} />
        </ToastProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return onDone;
}

async function fill(
  user: ReturnType<typeof userEvent.setup>,
  v: { name: string; kcal: string; p: string; f: string; c: string },
) {
  await user.type(screen.getByLabelText('Name'), v.name);
  await user.type(screen.getByLabelText('Calories (kcal)'), v.kcal);
  await user.type(screen.getByLabelText('Protein (g)'), v.p);
  await user.type(screen.getByLabelText('Fat (g)'), v.f);
  await user.type(screen.getByLabelText('Carbs (g)'), v.c);
}

beforeEach(() => {
  window.sessionStorage.clear();
  api.addUserFood.mockReset();
  api.addUserFood.mockResolvedValue({ error: null });
});

describe('CustomFoodForm', () => {
  it('saves a valid food with its portion', async () => {
    const user = userEvent.setup();
    const onDone = renderForm();
    await fill(user, { name: 'My paneer', kcal: '265', p: '18', f: '20', c: '1.2' });
    await user.click(screen.getByRole('button', { name: 'Add portion' }));
    await user.type(screen.getByLabelText('Grams'), '50');
    await user.click(screen.getByRole('button', { name: 'Save food' }));
    await waitFor(() => expect(onDone).toHaveBeenCalled());
    expect(api.addUserFood).toHaveBeenCalledTimes(1);
    expect(api.addUserFood.mock.calls[0]?.[0]).toMatchObject({
      name: 'My paneer',
      kcal_100g: 265,
      protein_100g: 18,
      fat_100g: 20,
      carbs_100g: 1.2,
      portions: [{ unit: 'katori', grams: 50 }],
    });
  });

  it('blocks calories that do not match the macros (more than 35 % off)', async () => {
    const user = userEvent.setup();
    const onDone = renderForm();
    // 4*10 + 4*10 = 80 kcal from macros; 130 entered is 38 % off.
    await fill(user, { name: 'Odd', kcal: '130', p: '10', f: '0', c: '10' });
    await user.click(screen.getByRole('button', { name: 'Save food' }));
    expect(await screen.findByRole('alert')).toHaveTextContent("Calories don't match");
    expect(api.addUserFood).not.toHaveBeenCalled();
    expect(onDone).not.toHaveBeenCalled();
  });

  it('asks for every number', async () => {
    const user = userEvent.setup();
    renderForm();
    await user.click(screen.getByRole('button', { name: 'Save food' }));
    expect(await screen.findByText('Enter a name.')).toBeInTheDocument();
    expect(screen.getByText(/between 0 and 900/)).toBeInTheDocument();
    expect(api.addUserFood).not.toHaveBeenCalled();
  });
});
