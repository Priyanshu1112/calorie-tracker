import { Link } from 'react-router-dom';
import { Card } from '../../components/Card';
import { Disclaimer } from '../../components/Disclaimer';
import { useProfile } from '../../hooks/useProfile';
import { useSession } from '../../hooks/useSession';
import ProfileForm from './ProfileForm';
import SharedRecipes from './SharedRecipes';
import TargetsForm from './TargetsForm';

// Legal pages exist (T-23); export and delete exist (T-22); reminders exist (T-24).
export const SETTINGS_LINKS = [
  { to: '/privacy', label: 'Privacy', ready: true },
  { to: '/terms', label: 'Terms', ready: true },
  { to: '/disclaimer', label: 'Disclaimer', ready: true },
  { to: '/about', label: 'About and licences', ready: true },
  { to: '/settings/profile', label: 'Public profile', ready: true },
  { to: '/people', label: 'Find people', ready: true },
  { to: '/settings/anime', label: 'Anime mode', ready: true },
  { to: '/settings/reminders', label: 'Reminders', ready: true },
  { to: '/settings/export', label: 'Export my data', ready: true },
  { to: '/settings/delete-account', label: 'Delete account', ready: true },
];

export default function Settings() {
  const { session } = useSession();
  const userId = session?.user.id;
  const { data: profile } = useProfile(userId);
  return (
    <main className="mx-auto flex max-w-xl flex-col gap-4 px-4 pt-4">
      <h1 className="text-[28px] font-semibold">Settings</h1>
      {profile && userId && (
        <>
          <TargetsForm profile={profile} userId={userId} />
          <ProfileForm profile={profile} userId={userId} />
        </>
      )}
      {profile && userId && <SharedRecipes />}
      <Card>
        <h2 className="mb-2 text-xl font-semibold">More</h2>
        <ul>
          {SETTINGS_LINKS.map((l) => (
            <li key={l.to}>
              <Link
                to={l.to}
                className="flex min-h-[44px] items-center justify-between focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
              >
                <span>{l.label}</span>
                {!l.ready && (
                  <span className="text-sm text-muted dark:text-muted-dark">Coming soon</span>
                )}
              </Link>
            </li>
          ))}
        </ul>
      </Card>
      <Card>
        <h2 className="text-xl font-semibold">Withdraw consent</h2>
        <p className="mt-1 text-sm text-muted dark:text-muted-dark">
          We cannot work without your data, so withdrawing consent deletes your account and all your
          data.
        </p>
        <Link
          to="/settings/delete-account"
          className="mt-3 inline-flex min-h-[44px] items-center underline"
        >
          Withdraw consent
        </Link>
      </Card>
      <Disclaimer />
    </main>
  );
}
