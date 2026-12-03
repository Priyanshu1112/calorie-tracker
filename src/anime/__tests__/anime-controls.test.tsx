import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AnimeProfile } from '../../api/anime';
import type { Profile } from '../../api/profiles';
import type { Target } from '../../api/targets';
import { Button } from '../../components/Button';
import { ToastProvider, useToast } from '../../components/Toast';
import { ANIME_DEFAULTS } from '../../hooks/useAnime';
import Today from '../../pages/Today/Today';
import { AnimeProvider } from '../AnimeContext';
import { SfxWord } from '../SfxWord';

const m = vi.hoisted(() => ({
  loadSakuga: vi.fn(),
  getAnimeProfile: vi.fn(),
  getProfile: vi.fn(),
  currentTarget: vi.fn(),
  listFoodLogs: vi.fn(),
  getDayStatus: vi.fn(),
  toastShow: vi.fn(),
  reduced: false,
}));

vi.mock('../loadSakuga', () => ({ loadSakuga: m.loadSakuga }));
vi.mock('../../hooks/useSession', () => ({
  useSession: () => ({ session: { user: { id: 'u1' } }, loading: false }),
}));
vi.mock('../../api/anime', () => ({
  getAnimeProfile: m.getAnimeProfile,
  saveAnimeProfile: vi.fn(),
}));
vi.mock('../../api/profiles', () => ({
  getProfile: m.getProfile,
  touchActive: vi.fn().mockResolvedValue({ error: null }),
}));
vi.mock('../../api/targets', () => ({ currentTarget: m.currentTarget }));
vi.mock('../../api/foodLogs', () => ({
  listFoodLogs: m.listFoodLogs,
  addFoodLog: vi.fn().mockResolvedValue({ error: null }),
  updateFoodLog: vi.fn().mockResolvedValue({ error: null }),
  softDeleteFoodLog: vi.fn().mockResolvedValue({ error: null }),
  addFoodLogs: vi.fn().mockResolvedValue({ error: null }),
  getDayStatus: m.getDayStatus,
  setDayComplete: vi.fn().mockResolvedValue({ error: null }),
}));
vi.mock('../../api/templates', () => ({
  listTemplates: vi.fn().mockResolvedValue({ data: [], error: null }),
  listAllTemplateItems: vi.fn().mockResolvedValue({ data: [], error: null }),
  listTemplateItems: vi.fn().mockResolvedValue({ data: [], error: null }),
  addTemplate: vi.fn(),
  addTemplateItems: vi.fn(),
  softDeleteTemplate: vi.fn(),
  softDeleteTemplateItem: vi.fn(),
}));
vi.mock('../../api/foods', () => ({
  searchFoods: vi.fn().mockResolvedValue({ data: [], error: null }),
  searchUserFoods: vi.fn().mockResolvedValue({ data: [], error: null }),
  getFoodsByIds: vi.fn().mockResolvedValue({ data: [], error: null }),
  getUserFoodsByIds: vi.fn().mockResolvedValue({ data: [], error: null }),
}));

// Stand-in for the vendored element (the real files are mocked away with loadSakuga).
if (!customElements.get('sakuga-toast')) {
  customElements.define(
    'sakuga-toast',
    class extends HTMLElement {
      show(msg?: string) {
        m.toastShow(msg);
      }
      hide() {}
    },
  );
}

if (!customElements.get('sakuga-progress')) {
  customElements.define(
    'sakuga-progress',
    class extends HTMLElement {
      set() {}
      reset() {}
    },
  );
}

const animeRow = (over: Partial<AnimeProfile> = {}): AnimeProfile => ({
  ...ANIME_DEFAULTS,
  id: 'a1',
  user_id: 'u1',
  created_at: '',
  updated_at: '',
  deleted_at: null,
  ...over,
});

const profile: Profile = {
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
};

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

function setup(anime: Partial<AnimeProfile> | null, reduced = false) {
  m.reduced = reduced;
  m.getAnimeProfile.mockResolvedValue({ data: anime ? animeRow(anime) : null, error: null });
}

function wrap(ui: React.ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <AnimeProvider>
        <ToastProvider>
          <MemoryRouter>{ui}</MemoryRouter>
        </ToastProvider>
      </AnimeProvider>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  m.loadSakuga.mockResolvedValue(undefined);
  m.getProfile.mockResolvedValue({ data: profile, error: null });
  m.currentTarget.mockResolvedValue({ data: target(), error: null });
  m.listFoodLogs.mockResolvedValue({ data: [], error: null });
  m.getDayStatus.mockResolvedValue({ data: null, error: null });
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: m.reduced && query.includes('prefers-reduced-motion'),
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
});

describe('anime controls', () => {
  it('anime off: plain button, loadSakuga never called', async () => {
    setup({ enabled: false });
    wrap(<Button>Save</Button>);
    expect(screen.getByRole('button', { name: 'Save' }).tagName).toBe('BUTTON');
    await new Promise((r) => setTimeout(r, 20));
    expect(m.loadSakuga).not.toHaveBeenCalled();
    expect(document.querySelector('sakuga-button')).toBeNull();
  });

  it('anime on + reduced motion: plain button, loadSakuga never called', async () => {
    setup({ enabled: true }, true);
    wrap(<Button>Save</Button>);
    await new Promise((r) => setTimeout(r, 20));
    expect(screen.getByRole('button', { name: 'Save' }).tagName).toBe('BUTTON');
    expect(m.loadSakuga).not.toHaveBeenCalled();
    expect(document.querySelector('sakuga-button')).toBeNull();
  });

  it('anime on: after load a sakuga-button replaces it and a click calls onClick once', async () => {
    setup({ enabled: true });
    const onClick = vi.fn();
    wrap(<Button onClick={onClick}>Save</Button>);
    // Until the files have loaded the plain button is shown (no layout jump).
    expect(screen.getByRole('button', { name: 'Save' }).tagName).toBe('BUTTON');
    await waitFor(() => expect(document.querySelector('sakuga-button')).not.toBeNull());
    expect(m.loadSakuga).toHaveBeenCalledTimes(1);
    expect(document.querySelector('sakuga-button')?.getAttribute('variant')).toBe('primary');
    await userEvent.click(document.querySelector('sakuga-button') as Element);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('calm intensity uses the quiet variant', async () => {
    setup({ enabled: true, intensity: 'calm' });
    wrap(<Button>Save</Button>);
    await waitFor(() => expect(document.querySelector('sakuga-button')).not.toBeNull());
    expect(document.querySelector('sakuga-button')?.getAttribute('variant')).toBe('secondary');
  });

  it('secondary buttons stay plain in anime mode', async () => {
    setup({ enabled: true });
    wrap(
      <>
        <Button>Main</Button>
        <Button variant="secondary">Other</Button>
      </>,
    );
    await waitFor(() => expect(document.querySelector('sakuga-button')).not.toBeNull());
    expect(screen.getByRole('button', { name: 'Other' }).tagName).toBe('BUTTON');
  });

  function Toaster({ kind }: { kind: 'success' | 'error' }) {
    const toast = useToast();
    return (
      <button type="button" onClick={() => toast.show('Hello', kind)}>
        go
      </button>
    );
  }

  it('success toast uses sakuga-toast', async () => {
    setup({ enabled: true });
    wrap(<Toaster kind="success" />);
    await waitFor(() => expect(document.querySelector('sakuga-toast')).not.toBeNull());
    await userEvent.click(screen.getByText('go'));
    expect(m.toastShow).toHaveBeenCalledWith('Hello');
  });

  it('error toast never uses sakuga-toast', async () => {
    setup({ enabled: true });
    wrap(<Toaster kind="error" />);
    await waitFor(() => expect(document.querySelector('sakuga-toast')).not.toBeNull());
    await userEvent.click(screen.getByText('go'));
    expect(m.toastShow).not.toHaveBeenCalled();
    expect(screen.getByText('Hello')).toBeInTheDocument();
  });

  it('Today: kcal shown -> sakuga-progress; hideKcal -> none', async () => {
    setup({ enabled: true });
    const { unmount } = wrap(<Today />);
    await waitFor(() => expect(document.querySelector('sakuga-progress')).not.toBeNull());
    unmount();

    m.currentTarget.mockResolvedValue({
      data: target({ hidden: true, kcal: null, protein_g: null, fat_g: null, carbs_g: null }),
      error: null,
    });
    wrap(<Today />);
    await screen.findByTestId('logged-summary');
    // Anime is on and loaded (the Day complete switch is drawn by Sakuga) but no kcal progress.
    await waitFor(() => expect(document.querySelector('sakuga-toggle')).not.toBeNull());
    expect(document.querySelector('sakuga-progress')).toBeNull();
  });

  it('flagged users get no kcal progress either', async () => {
    setup({ enabled: true });
    m.getProfile.mockResolvedValue({ data: { ...profile, safety_flags: ['ed'] }, error: null });
    wrap(<Today />);
    await screen.findByTestId('logged-summary');
    // Anime is on and loaded (the Day complete switch is drawn by Sakuga) but no kcal progress.
    await waitFor(() => expect(document.querySelector('sakuga-toggle')).not.toBeNull());
    expect(document.querySelector('sakuga-progress')).toBeNull();
  });
});

describe('SfxWord', () => {
  it('draws for normal/hype with sfx, hides itself after 900 ms', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      setup({ enabled: true, intensity: 'hype', sfx: true });
      wrap(<SfxWord text="LOGGED!" />);
      await waitFor(() => expect(screen.getByTestId('sfx-word')).toBeInTheDocument());
      expect(screen.getByTestId('sfx-word')).toHaveAttribute('aria-hidden', 'true');
      await act(async () => {
        await vi.advanceTimersByTimeAsync(950);
      });
      expect(screen.queryByTestId('sfx-word')).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  it.each([
    ['sfx off', { enabled: true, sfx: false }, false],
    ['calm', { enabled: true, intensity: 'calm' as const }, false],
    ['anime off', { enabled: false }, false],
    ['reduced motion', { enabled: true }, true],
  ])('does not draw: %s', async (_n, row, reduced) => {
    setup(row, reduced);
    wrap(<SfxWord text="LOGGED!" />);
    await new Promise((r) => setTimeout(r, 30));
    expect(screen.queryByTestId('sfx-word')).toBeNull();
  });
});
