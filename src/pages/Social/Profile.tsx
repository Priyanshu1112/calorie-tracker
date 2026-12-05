import { Link, useParams } from 'react-router-dom';
import { Card } from '../../components/Card';
import { EmptyState } from '../../components/EmptyState';
import { useProfileCounts, useProfileDishes, useSocialProfile } from '../../hooks/useSocial';
import { useSession } from '../../hooks/useSession';
import { DietsSection } from '../Diets/ProfileDiets';
import { FollowButton } from './FollowButton';
import { RoleBadge } from './RoleBadge';

export const NOT_PUBLIC_TEXT = 'This profile is not public.';

/** /u/:id. Anonymous, banned and missing profiles all show the same "not public" text. */
export default function Profile() {
  const { id = '' } = useParams();
  const { session } = useSession();
  const profile = useSocialProfile(id);
  const visible = profile.data ?? null;
  const counts = useProfileCounts(id, visible !== null);
  const dishes = useProfileDishes(id, visible !== null);
  const mine = session?.user.id === id;

  if (profile.isPending) return <p className="p-4">Loading…</p>;
  if (profile.isError) return <p className="p-4">Couldn't load. Check internet and refresh.</p>;
  if (!visible || (visible.mode !== 'public' && !mine)) {
    return (
      <main className="mx-auto max-w-xl px-4 pt-4">
        <EmptyState title={NOT_PUBLIC_TEXT} text="The person may have switched to anonymous." />
      </main>
    );
  }

  return (
    <main className="mx-auto flex max-w-xl flex-col gap-4 px-4 pt-4">
      <h1 className="break-words text-[28px] font-semibold">{visible.display_name}</h1>
      <div className="flex flex-wrap items-center gap-2">
        <RoleBadge role={visible.role} verified={visible.role_verified} />
      </div>
      {visible.bio && <p>{visible.bio}</p>}
      {mine && visible.mode !== 'public' && (
        <p className="text-sm text-muted dark:text-muted-dark">
          Only you can see this. Your profile is anonymous.
        </p>
      )}
      <div className="flex items-center gap-6">
        <p aria-label="Followers">
          <span className="text-[28px] font-semibold">{counts.data?.followers ?? 0}</span>{' '}
          <span className="text-sm text-muted dark:text-muted-dark">followers</span>
        </p>
        <p aria-label="Following">
          <span className="text-[28px] font-semibold">{counts.data?.following ?? 0}</span>{' '}
          <span className="text-sm text-muted dark:text-muted-dark">following</span>
        </p>
      </div>
      {mine ? (
        <Link to="/settings/profile" className="inline-flex min-h-[44px] items-center underline">
          Edit my profile
        </Link>
      ) : (
        <FollowButton userId={id} name={visible.display_name} />
      )}
      <DietsSection name={visible.display_name} role={visible.role} />
      <Card className="flex flex-col gap-2" role="region" aria-label="Shared recipes">
        <h2 className="text-xl font-semibold">Shared recipes</h2>
        {dishes.data && dishes.data.length === 0 && (
          <p className="text-sm text-muted dark:text-muted-dark">No recipes shared with a name.</p>
        )}
        <ul>
          {(dishes.data ?? []).map((d) => (
            <li key={d.id} className="border-t border-muted/20 first:border-t-0">
              <Link
                to={`/community/${d.id}`}
                className="flex min-h-[44px] items-center justify-between gap-2 underline"
              >
                <span className="truncate">{d.name}</span>
                <span className="text-xs text-muted no-underline dark:text-muted-dark">
                  used by {d.used_count}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </Card>
    </main>
  );
}
