import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Card } from '../../components/Card';
import { EmptyState } from '../../components/EmptyState';
import { Input } from '../../components/Input';
import { ROLES, roleLabel, SEARCH_MIN_CHARS } from '../../api/social';
import type { Role } from '../../api/social';
import { useOnline } from '../../hooks/useOnline';
import { usePeopleSearch } from '../../hooks/useSocial';
import { FollowButton } from './FollowButton';
import { RoleBadge } from './RoleBadge';

const FILTERS = ROLES.filter((r) => r !== 'user');

/** Find public profiles by name, optionally by role. Needs internet. */
export default function PeopleSearch() {
  const online = useOnline();
  const [text, setText] = useState('');
  const [role, setRole] = useState<Role | null>(null);
  const search = usePeopleSearch(text, role);
  const long = text.trim().length >= SEARCH_MIN_CHARS;

  return (
    <main className="mx-auto flex max-w-xl flex-col gap-4 px-4 pt-4">
      <h1 className="text-[28px] font-semibold">People</h1>
      {!online && (
        <p className="text-sm text-muted dark:text-muted-dark">Needs internet to search people.</p>
      )}
      <Input
        label="Search by name"
        value={text}
        autoComplete="off"
        onChange={(e) => setText(e.target.value)}
      />
      <div role="group" aria-label="Role filter" className="flex flex-wrap gap-2">
        <Chip active={role === null} onClick={() => setRole(null)} label="All" />
        {FILTERS.map((r) => (
          <Chip key={r} active={role === r} onClick={() => setRole(r)} label={roleLabel(r)} />
        ))}
      </div>
      {!long && (
        <p className="text-sm text-muted dark:text-muted-dark">
          Type at least {SEARCH_MIN_CHARS} letters. Only people with a public profile show up.
        </p>
      )}
      {search.isError && (
        <p className="text-sm text-danger">Couldn't search. Check internet and try again.</p>
      )}
      {long && search.data && search.data.length === 0 && (
        <EmptyState title="No one found" text="Try another name or role." />
      )}
      <ul aria-label="Search results" className="flex flex-col gap-2">
        {(search.data ?? []).map((p) => (
          <li key={p.user_id}>
            <Card className="flex items-center justify-between gap-2">
              <Link
                to={`/u/${p.user_id}`}
                className="flex min-h-[44px] min-w-0 flex-1 flex-col justify-center"
              >
                <span className="truncate font-semibold">{p.display_name}</span>
                <span className="flex flex-wrap items-center gap-2 text-xs text-muted dark:text-muted-dark">
                  <RoleBadge role={p.role} verified={p.role_verified} />
                  <span>
                    {p.followers} follower{p.followers === 1 ? '' : 's'}
                  </span>
                </span>
              </Link>
              <FollowButton userId={p.user_id} name={p.display_name} />
            </Card>
          </li>
        ))}
      </ul>
    </main>
  );
}

function Chip({ active, onClick, label }: { active: boolean; onClick: () => void; label: string }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`min-h-[44px] rounded-full border px-4 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ${active ? 'border-primary bg-primary text-[#0B0F14]' : 'border-muted/40 bg-surface text-text dark:bg-surface-dark dark:text-text-dark'}`}
    >
      {label}
    </button>
  );
}
