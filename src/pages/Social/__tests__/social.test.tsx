import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '../../../components/Toast';
import PeopleSearch from '../PeopleSearch';
import Profile from '../Profile';
import { PublicConsentSheet } from '../ProfileEdit';
import { RoleBadge } from '../RoleBadge';

const api = vi.hoisted(() => ({
  searchProfiles: vi.fn(),
  getProfileById: vi.fn(),
  getProfileCounts: vi.fn(),
  getProfileDishes: vi.fn(),
  isFollowing: vi.fn(),
  followUser: vi.fn(),
  unfollowUser: vi.fn(),
}));

vi.mock('../../../hooks/useSession', () => ({
  useSession: () => ({ session: { user: { id: 'me' } }, loading: false }),
}));
vi.mock('../../../api/social', async (importOriginal) => {
  const original = await importOriginal<typeof import('../../../api/social')>();
  return { ...original, ...api };
});

function wrap(ui: React.ReactNode, path = '/') {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <ToastProvider>
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            <Route path="/" element={ui} />
            <Route path="/u/:id" element={ui} />
          </Routes>
        </MemoryRouter>
      </ToastProvider>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  api.isFollowing.mockResolvedValue({ data: null, error: null });
  api.getProfileCounts.mockResolvedValue({ data: [{ followers: 1, following: 0 }], error: null });
  api.getProfileDishes.mockResolvedValue({ data: [], error: null });
});

describe('RoleBadge', () => {
  it.each([
    ['trainer', 'Trainer · not verified'],
    ['gym_owner', 'Gym owner · not verified'],
    ['dietitian', 'Dietitian · not verified'],
    ['physiotherapist', 'Physiotherapist · not verified'],
  ])('%s -> %s', (role, text) => {
    render(<RoleBadge role={role} />);
    expect(screen.getByText(text)).toBeInTheDocument();
  });
  it('shows no badge for user', () => {
    const { container } = render(<RoleBadge role="user" />);
    expect(container).toBeEmptyDOMElement();
  });
  it('verified branch reads "verified" (unreachable until T-68)', () => {
    render(<RoleBadge role="trainer" verified />);
    expect(screen.getByText('Trainer · verified')).toBeInTheDocument();
  });
});

describe('PublicConsentSheet', () => {
  it('needs the checkbox before Make public works', async () => {
    const onConfirm = vi.fn();
    render(<PublicConsentSheet open onConfirm={onConfirm} onClose={() => undefined} />);
    expect(
      screen.getByText(/your display name, role, short bio and follower count/),
    ).toBeInTheDocument();
    const btn = screen.getByRole('button', { name: 'Make public' });
    expect(btn).toBeDisabled();
    await userEvent.click(screen.getByRole('checkbox'));
    expect(btn).toBeEnabled();
    await userEvent.click(btn);
    expect(onConfirm).toHaveBeenCalledOnce();
  });
});

describe('PeopleSearch', () => {
  it('does not search under 2 characters, then lists results with badge and follow', async () => {
    api.searchProfiles.mockResolvedValue({
      data: [
        {
          user_id: 'p1',
          display_name: 'Asha Fit',
          role: 'trainer',
          role_verified: false,
          bio: null,
          followers: 2,
        },
      ],
      error: null,
    });
    wrap(<PeopleSearch />);
    await userEvent.type(screen.getByLabelText('Search by name'), 'a');
    expect(api.searchProfiles).not.toHaveBeenCalled();
    await userEvent.type(screen.getByLabelText('Search by name'), 's');
    expect(await screen.findByText('Asha Fit')).toBeInTheDocument();
    expect(screen.getByText('Trainer · not verified')).toBeInTheDocument();
    expect(api.searchProfiles).toHaveBeenCalledWith('as', null);
    await userEvent.click(screen.getByRole('button', { name: 'Trainer' }));
    await waitFor(() => expect(api.searchProfiles).toHaveBeenCalledWith('as', 'trainer'));
    api.followUser.mockResolvedValue({ error: null });
    await userEvent.click(await screen.findByRole('button', { name: 'Follow Asha Fit' }));
    expect(api.followUser).toHaveBeenCalledWith('p1');
  });
});

describe('Profile', () => {
  it('shows "This profile is not public." when the row is hidden', async () => {
    api.getProfileById.mockResolvedValue({ data: null, error: null });
    wrap(<Profile />, '/u/x1');
    expect(await screen.findByText('This profile is not public.')).toBeInTheDocument();
    expect(api.getProfileCounts).not.toHaveBeenCalled();
  });
  it('shows name, badge, bio and counts of a public profile', async () => {
    api.getProfileById.mockResolvedValue({
      data: {
        user_id: 'x1',
        display_name: 'Asha Fit',
        mode: 'public',
        role: 'dietitian',
        role_verified: false,
        bio: 'Hello',
      },
      error: null,
    });
    wrap(<Profile />, '/u/x1');
    expect(await screen.findByRole('heading', { name: 'Asha Fit' })).toBeInTheDocument();
    expect(screen.getByText('Dietitian · not verified')).toBeInTheDocument();
    expect(screen.getByText('Hello')).toBeInTheDocument();
    await waitFor(() => expect(screen.getByLabelText('Followers')).toHaveTextContent('1'));
  });
});
