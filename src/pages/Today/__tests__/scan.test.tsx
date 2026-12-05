import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { LookupResult } from '../../../api/offProducts';
import { ToastProvider } from '../../../components/Toast';

const api = vi.hoisted(() => ({
  lookupBarcode: vi.fn(),
}));

vi.mock('../../../api/offProducts', async (orig) => ({
  ...(await orig<typeof import('../../../api/offProducts')>()),
  lookupBarcode: api.lookupBarcode,
}));
vi.mock('../../../api/client', () => ({ supabase: {} }));
vi.mock('../../../api/foods', () => ({
  searchFoods: vi.fn().mockResolvedValue({ data: [], error: null }),
  searchUserFoods: vi.fn().mockResolvedValue({ data: [], error: null }),
  getFoodsByIds: vi.fn().mockResolvedValue({ data: [], error: null }),
  getUserFoodsByIds: vi.fn().mockResolvedValue({ data: [], error: null }),
  addUserFood: vi.fn().mockResolvedValue({ error: null }),
  listUserFoods: vi.fn().mockResolvedValue({ data: [], error: null }),
}));
vi.mock('../../../api/templates', () => ({
  listTemplates: vi.fn().mockResolvedValue({ data: [], error: null }),
  listAllTemplateItems: vi.fn().mockResolvedValue({ data: [], error: null }),
}));
vi.mock('../../../api/foodLogs', () => ({
  listRecentLogs: vi.fn().mockResolvedValue({ data: [], error: null }),
}));
vi.mock('../../../scan/decode', () => ({ startScan: vi.fn() }));

import { AddFoodSheet } from '../AddFoodSheet';
import { ScanSheet } from '../ScanSheet';

const GTIN = '4006381333931';
const product = {
  barcode: GTIN,
  name: 'Choco spread',
  brand: 'Acme',
  kcal_100g: 540,
  protein_100g: 6,
  fat_100g: 31,
  carbs_100g: 57,
  fiber_100g: null,
  serving_g: 15,
  energy_warning: 'ok' as const,
};

function wrap(ui: React.ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <ToastProvider>{ui}</ToastProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const sheet = (hideKcal = false) =>
  wrap(<ScanSheet hideKcal={hideKcal} onBack={vi.fn()} onAddProduct={vi.fn()} onDone={vi.fn()} />);

async function typeAndLookup(result: LookupResult) {
  api.lookupBarcode.mockResolvedValue(result);
  const user = userEvent.setup();
  await user.click(screen.getByRole('button', { name: 'Type the barcode' }));
  await user.type(screen.getByLabelText('Barcode number'), GTIN);
  await user.click(screen.getByRole('button', { name: 'Look up' }));
  return user;
}

beforeEach(() => {
  api.lookupBarcode.mockReset();
});
afterEach(() => vi.restoreAllMocks());

describe('ScanSheet', () => {
  it('says where the picture goes before the camera starts', () => {
    sheet();
    expect(
      screen.getByText(/The camera picture stays on this phone\. Only the barcode number/),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Start camera' })).toBeInTheDocument();
  });

  it('manual digits: shows the product as not verified, never with a tick', async () => {
    sheet();
    await typeAndLookup({ status: 'found', product });
    expect(await screen.findByText('Choco spread')).toBeInTheDocument();
    expect(api.lookupBarcode).toHaveBeenCalledWith(GTIN);
    expect(screen.getByText('Open Food Facts · not verified')).toBeInTheDocument();
    expect(screen.queryByText('✓')).toBeNull();
    expect(screen.getByText(/540 kcal/)).toBeInTheDocument();
  });

  it('hides kcal numbers but keeps macros when hideKcal is set', async () => {
    sheet(true);
    await typeAndLookup({ status: 'found', product });
    await screen.findByText('Choco spread');
    expect(document.body).not.toHaveTextContent(/kcal/i);
    expect(document.body).toHaveTextContent('Protein 6 g');
  });

  it('shows "Check the label" for a warning product', async () => {
    sheet();
    await typeAndLookup({ status: 'found', product: { ...product, energy_warning: 'warning' } });
    expect(await screen.findByText('Check the label')).toBeInTheDocument();
  });

  it('not found opens the custom food form with the barcode hint and an empty name', async () => {
    sheet();
    const user = await typeAndLookup({ status: 'not_found' });
    expect(await screen.findByText(/Not found on Open Food Facts/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Add as my own food' }));
    expect(screen.getByText(`Barcode ${GTIN}`)).toBeInTheDocument();
    expect(screen.getByLabelText('Name')).toHaveValue('');
  });

  it('busy shows the retry message', async () => {
    sheet();
    await typeAndLookup({ status: 'busy' });
    expect(await screen.findByText(/Open Food Facts is busy/)).toBeInTheDocument();
  });

  it('an invalid number is rejected without a lookup', async () => {
    sheet();
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Type the barcode' }));
    await user.type(screen.getByLabelText('Barcode number'), '12345678');
    await user.click(screen.getByRole('button', { name: 'Look up' }));
    expect(await screen.findByText(/not a valid barcode/)).toBeInTheDocument();
    expect(api.lookupBarcode).not.toHaveBeenCalled();
  });

  it('shows the offline message when offline', () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    sheet();
    expect(screen.getByText(/You're offline\. Scanning needs internet/)).toBeInTheDocument();
  });
});

describe('Scan barcode button', () => {
  const addSheet = () =>
    wrap(
      <AddFoodSheet
        meal="snacks"
        dietType="veg"
        userId="u1"
        onClose={vi.fn()}
        onAdd={vi.fn()}
        onAddOff={vi.fn()}
        onApplyTemplate={vi.fn()}
      />,
    );

  it('is enabled online', async () => {
    addSheet();
    await waitFor(() => expect(screen.getByTestId('scan-barcode')).toBeEnabled());
    expect(screen.getByTestId('scan-barcode')).toHaveTextContent('Scan barcode');
  });

  it('is disabled offline', async () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    addSheet();
    const b = await screen.findByTestId('scan-barcode');
    expect(b).toBeDisabled();
  });
});
