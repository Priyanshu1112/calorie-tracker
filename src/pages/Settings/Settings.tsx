import { Link } from 'react-router-dom';
import { Card } from '../../components/Card';
import { Disclaimer } from '../../components/Disclaimer';
import { useProfile } from '../../hooks/useProfile';
import { useSession } from '../../hooks/useSession';
import ProfileForm from './ProfileForm';
import TargetsForm from './TargetsForm';

// Destinations for T-22 (export, delete), T-23 (legal) and T-24 (reminders); they do not exist yet.
export const SETTINGS_LINKS = [
  { to: '/privacy', label: 'Privacy' },
  { to: '/terms', label: 'Terms' },
  { to: '/disclaimer', label: 'Disclaimer' },
  { to: '/settings/reminders', label: 'Reminders' },
  { to: '/settings/export', label: 'Export my data' },
  { to: '/settings/delete', label: 'Delete account' },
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
                <span className="text-sm text-muted dark:text-muted-dark">Coming soon</span>
              </Link>
            </li>
          ))}
        </ul>
      </Card>
      <Disclaimer />
    </main>
  );
}
