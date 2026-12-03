import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { vi } from 'vitest';
import type { AnimeProfile } from '../../../api/anime';
import type { Profile } from '../../../api/profiles';
import { ToastProvider } from '../../../components/Toast';
import { ANIME_DEFAULTS } from '../../../hooks/useAnime';

const m = vi.hoisted(() => ({
  getAnimeProfile: vi.fn(),
  saveAnimeProfile: vi.fn(),
  profile: { safety_flags: [] as string[] },
}));
vi.mock('../../../api/anime', () => ({
  getAnimeProfile: m.getAnimeProfile,
  saveAnimeProfile: m.saveAnimeProfile,
}));
vi.mock('../../../hooks/useSession', () => ({
  useSession: () => ({ session: { user: { id: 'u' } } }),
}));
vi.mock('../../../hooks/useProfile', () => ({
  useProfile: () => ({ data: m.profile as Profile }),
}));

import Anime from '../Anime';

const row = (over: Partial<AnimeProfile> = {}): AnimeProfile => ({
  ...ANIME_DEFAULTS,
  id: 'r1',
  user_id: 'u',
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
          <Anime />
        </MemoryRouter>
      </ToastProvider>
    </QueryClientProvider>,
  );
}

describe('Anime settings', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    m.profile = { safety_flags: [] };
    m.getAnimeProfile.mockResolvedValue({ data: null, error: null });
    m.saveAnimeProfile.mockImplementation((r: Partial<AnimeProfile>) => {
      m.getAnimeProfile.mockResolvedValue({ data: row(r), error: null });
      return Promise.resolve({ data: row(r), error: null });
    });
  });

  it('renders with the switch off and no extra controls', async () => {
    renderPage();
    const sw = await screen.findByRole('switch', { name: 'Anime mode' });
    expect(sw).not.toBeChecked();
    expect(screen.queryByText('Intensity')).toBeNull();
    expect(screen.getByText('Not medical advice.')).toBeInTheDocument();
  });

  it('saves enabled: true when the switch is turned on', async () => {
    renderPage();
    await userEvent.click(await screen.findByRole('switch', { name: 'Anime mode' }));
    expect(m.saveAnimeProfile).toHaveBeenCalledTimes(1);
    expect(m.saveAnimeProfile.mock.calls[0]?.[0]).toMatchObject({ enabled: true });
    expect(await screen.findByText('Intensity')).toBeInTheDocument();
  });

  it('shows the controls-only note for a flagged profile', async () => {
    m.profile = { safety_flags: ['eating_disorder'] };
    renderPage();
    expect(
      await screen.findByText(/Anime mode will only change how buttons look and move/),
    ).toBeInTheDocument();
  });

  it('hides the note when there are no flags', async () => {
    renderPage();
    await screen.findByRole('switch', { name: 'Anime mode' });
    expect(screen.queryByText(/will only change how buttons look/)).toBeNull();
  });

  it('disables every outfit except tee', async () => {
    m.getAnimeProfile.mockResolvedValue({ data: row({ enabled: true }), error: null });
    renderPage();
    const select = await screen.findByLabelText('Outfit');
    const options = Array.from(select.querySelectorAll('option'));
    expect(options).toHaveLength(6);
    for (const o of options) expect(o.disabled).toBe(o.value !== 'tee');
    expect(options[1]?.textContent).toContain('Unlocks with rank');
  });
});
