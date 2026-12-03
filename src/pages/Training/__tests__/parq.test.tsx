import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { vi } from 'vitest';
import type { Profile } from '../../../api/profiles';
import { ToastProvider } from '../../../components/Toast';
import { PARQ_CLEARANCE_MESSAGE, PARQ_QUESTIONS } from '../../../lib/parq';

const m = vi.hoisted(() => ({
  getParq: vi.fn(),
  saveParq: vi.fn(),
  profile: { safety_flags: [] as string[] },
}));
vi.mock('../../../api/parq', () => ({ getParq: m.getParq, saveParq: m.saveParq }));
vi.mock('../../../hooks/useSession', () => ({
  useSession: () => ({ session: { user: { id: 'u' } } }),
}));
vi.mock('../../../hooks/useProfile', () => ({
  useProfile: () => ({ data: m.profile as Profile, isPending: false }),
}));

import Parq from '../Parq';

function renderPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <ToastProvider>
        <MemoryRouter>
          <Parq />
        </MemoryRouter>
      </ToastProvider>
    </QueryClientProvider>,
  );
}

describe('Parq page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    m.profile = { safety_flags: [] };
    m.getParq.mockResolvedValue({ data: null, error: null });
    m.saveParq.mockResolvedValue({ data: { id: 'r' }, error: null });
  });

  it('keeps Save disabled until all 7 questions are answered', async () => {
    renderPage();
    const save = await screen.findByRole('button', { name: 'Save' });
    expect(save).toBeDisabled();
    for (let i = 1; i <= 6; i++) {
      await userEvent.click(screen.getByRole('button', { name: `No, question ${i}` }));
    }
    expect(save).toBeDisabled();
    await userEvent.click(screen.getByRole('button', { name: 'No, question 7' }));
    expect(save).toBeEnabled();
    expect(screen.queryByText(PARQ_CLEARANCE_MESSAGE)).toBeNull();
  });

  it('shows the exact clearance message when any answer is Yes', async () => {
    renderPage();
    await screen.findByRole('button', { name: 'Save' });
    for (let i = 1; i <= PARQ_QUESTIONS.length; i++) {
      await userEvent.click(
        screen.getByRole('button', { name: `${i === 4 ? 'Yes' : 'No'}, question ${i}` }),
      );
    }
    expect(screen.getByText(PARQ_CLEARANCE_MESSAGE)).toBeInTheDocument();
  });
});
