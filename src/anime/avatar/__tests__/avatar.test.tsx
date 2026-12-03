import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { vi } from 'vitest';
import type { AnimeProfile } from '../../../api/anime';
import { ToastProvider } from '../../../components/Toast';
import { ANIME_DEFAULTS } from '../../../hooks/useAnime';
import { Avatar } from '../Avatar';
import type { AvatarProps } from '../Avatar';
import { BODY_TARGETS } from '../../../lib/anime';
import { bellyOffset, geometry, torsoRoundness, shoulderHalfWidth, waistHalfWidth } from '../parts';
import { SKIN_HEX } from '../palette';

const m = vi.hoisted(() => ({ getAnimeProfile: vi.fn(), saveAnimeProfile: vi.fn() }));
vi.mock('../../../api/anime', () => ({
  getAnimeProfile: m.getAnimeProfile,
  saveAnimeProfile: m.saveAnimeProfile,
}));
vi.mock('../../../hooks/useSession', () => ({
  useSession: () => ({ session: { user: { id: 'u' } } }),
}));

import AvatarEditor from '../../../pages/Settings/AvatarEditor';

const base: AvatarProps = {
  face: {
    skinTone: 4,
    hairColor: 'black',
    hairLength: 'short',
    faceShape: 'oval',
    beard: 'none',
    glasses: false,
  },
  body: { shoulder: 0, chest: 0, arm: 0, waist: 0, fat: 0 },
  outfit: 'tee',
  pose: 'stand',
  aura: null,
  title: 'Your avatar',
};

describe('body geometry (cosmetic)', () => {
  it('shoulder half-width = 38 + 4 x shoulder', () => {
    expect(shoulderHalfWidth(0)).toBe(38);
    expect(shoulderHalfWidth(3)).toBe(50);
    expect(shoulderHalfWidth(-3)).toBe(26);
  });
  it('waist half-width = 28 + 3 x waist', () => {
    expect(waistHalfWidth(-2)).toBe(22);
  });
  it('fat sets roundness and belly', () => {
    expect(torsoRoundness(-3)).toBe(0);
    expect(bellyOffset(-3)).toBe(0);
    expect(torsoRoundness(2)).toBe(10);
    expect(bellyOffset(2)).toBe(4);
  });
  it('physique targets are visibly distinct: mass shoulders are 16 px wider than lean', () => {
    expect(geometry(BODY_TARGETS.mass).sw - geometry(BODY_TARGETS.lean).sw).toBeGreaterThanOrEqual(
      16,
    );
  });
  it('has 8 skin tones', () => {
    expect(SKIN_HEX).toHaveLength(8);
  });
});

describe('Avatar', () => {
  it('is an image with the given accessible name', () => {
    render(<Avatar {...base} />);
    expect(screen.getByRole('img', { name: 'Your avatar' })).toBeInTheDocument();
  });
  it('renders glasses only when asked', () => {
    const { container, rerender } = render(<Avatar {...base} />);
    expect(container.querySelector('[data-part="glasses"]')).toBeNull();
    rerender(<Avatar {...base} face={{ ...base.face, glasses: true }} />);
    expect(container.querySelector('[data-part="glasses"]')).not.toBeNull();
  });
  it('renders a beard only when not none', () => {
    const { container, rerender } = render(<Avatar {...base} />);
    expect(container.querySelector('[data-part="beard"]')).toBeNull();
    rerender(<Avatar {...base} face={{ ...base.face, beard: 'full' }} />);
    expect(container.querySelector('[data-part="beard"]')).not.toBeNull();
  });
  it('renders the aura only for a level above 0', () => {
    const { container, rerender } = render(<Avatar {...base} />);
    expect(container.querySelector('[data-part="aura"]')).toBeNull();
    rerender(<Avatar {...base} aura={{ color: '#7c5cff', level: 0 }} />);
    expect(container.querySelector('[data-part="aura"]')).toBeNull();
    rerender(<Avatar {...base} aura={{ color: '#7c5cff', level: 3 }} />);
    expect(container.querySelectorAll('[data-part="aura"] ellipse')).toHaveLength(3);
  });
  it('draws every outfit, pose, hair length and face shape', () => {
    for (const outfit of ['tee', 'hoodie', 'gi', 'jacket', 'armor', 'cape'] as const)
      for (const pose of ['stand', 'flex', 'rest'] as const) {
        const { container, unmount } = render(<Avatar {...base} outfit={outfit} pose={pose} />);
        expect(container.querySelector('[data-part="outfit"]')).not.toBeNull();
        unmount();
      }
    for (const hairLength of ['bald', 'buzz', 'short', 'medium', 'long'] as const)
      for (const faceShape of ['oval', 'round', 'square', 'long', 'heart'] as const) {
        const { container, unmount } = render(
          <Avatar {...base} face={{ ...base.face, hairLength, faceShape }} />,
        );
        expect(container.querySelector('[data-part="front-hair"]') !== null).toBe(
          hairLength !== 'bald',
        );
        unmount();
      }
  });
});

describe('AvatarEditor', () => {
  it('saves the picked skin tone', async () => {
    m.getAnimeProfile.mockResolvedValue({ data: null, error: null });
    m.saveAnimeProfile.mockImplementation((r: Partial<AnimeProfile>) =>
      Promise.resolve({ data: { ...ANIME_DEFAULTS, ...r }, error: null }),
    );
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <ToastProvider>
          <MemoryRouter>
            <AvatarEditor />
          </MemoryRouter>
        </ToastProvider>
      </QueryClientProvider>,
    );
    await userEvent.click(await screen.findByRole('radio', { name: 'Skin tone 6' }));
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(m.saveAnimeProfile).toHaveBeenCalledTimes(1);
    expect(m.saveAnimeProfile.mock.calls[0]?.[0]).toMatchObject({ skin_tone: 6 });
  });
});
