import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { parseEnumParam, withParam } from '../../lib/urlParams';
import { Button } from '../../components/Button';
import { Disclaimer } from '../../components/Disclaimer';
import { EmptyState } from '../../components/EmptyState';
import { useOnline } from '../../hooks/useOnline';
import { useProfile } from '../../hooks/useProfile';
import { useSession } from '../../hooks/useSession';
import { useHideKcal } from '../../hooks/useCommunityDish';
import { useDietsAccess, usePostedDietList } from '../../hooks/usePostedDiets';
import type { DietType } from '../../api/postedDiets';
import { DietCard, DIET_TYPE_LABEL } from './DietCard';
import { DietsFlagged } from './DietsFlagged';

export const NOT_CHECKED_TEXT = 'Plans from other users are not checked by us. Not medical advice.';
const TYPES: DietType[] = ['veg', 'egg', 'nonveg', 'jain'];

function Chip({ active, onClick, label }: { active: boolean; onClick: () => void; label: string }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`min-h-[44px] rounded-full border px-4 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ${active ? 'border-primary bg-primary font-semibold text-[#0B0F14]' : 'border-muted/40 bg-surface dark:bg-surface-dark'}`}
    >
      {label}
    </button>
  );
}

/** /diets: diets posted by trainers and dietitians. Following (newest) and All (best rated). */
export default function DietsHome() {
  const access = useDietsAccess();
  if (access === 'flagged') return <DietsFlagged />;
  if (access === 'loading') return <p className="p-4">Loading…</p>;
  if (access === 'error') {
    return <p className="p-4">Couldn't load. Check internet and refresh.</p>;
  }
  return <Feed />;
}

const FEED_TABS = ['following', 'all'] as const;
type FeedTab = (typeof FEED_TABS)[number];

function Feed() {
  const online = useOnline();
  const { session } = useSession();
  const { data: profile } = useProfile(session?.user.id);
  const hideKcal = useHideKcal();
  const [params, setParams] = useSearchParams();
  const tab = parseEnumParam(params.get('tab'), FEED_TABS, 'all');
  const setTab = (t: FeedTab): void =>
    setParams((p) => withParam(p, 'tab', t, 'all'));
  const own = TYPES.find((t) => t === profile?.diet_type) ?? null;
  const [type, setType] = useState<DietType | null | undefined>(undefined);
  const dietType = type === undefined ? own : type;
  const list = usePostedDietList({ enabled: true, tab, dietType });

  return (
    <main className="mx-auto flex max-w-xl flex-col gap-4 px-4 pb-8 pt-4 text-text dark:text-text-dark">
      <h1 className="text-[28px] font-semibold">Diets</h1>
      <p className="text-sm text-muted dark:text-muted-dark">{NOT_CHECKED_TEXT}</p>
      {!online && (
        <p role="status" className="text-sm text-muted dark:text-muted-dark">
          Needs internet to browse diets.
        </p>
      )}
      <div role="tablist" aria-label="Diet feed" className="flex gap-2">
        {FEED_TABS.map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            aria-selected={tab === t}
            onClick={() => setTab(t)}
            className={`min-h-[44px] flex-1 rounded-card text-base focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ${tab === t ? 'bg-primary font-semibold text-[#0B0F14]' : 'bg-surface dark:bg-surface-dark'}`}
          >
            {t === 'following' ? 'Following' : 'All'}
          </button>
        ))}
      </div>
      <div role="group" aria-label="Diet type filter" className="flex flex-wrap gap-2">
        <Chip active={dietType === null} onClick={() => setType(null)} label="Any" />
        {TYPES.map((t) => (
          <Chip
            key={t}
            active={dietType === t}
            onClick={() => setType(t)}
            label={DIET_TYPE_LABEL[t] ?? t}
          />
        ))}
      </div>
      {list.isError && (
        <p className="text-sm text-danger">Couldn't load diets. Check internet and refresh.</p>
      )}
      {list.isPending && !list.isError && <p>Loading…</p>}
      {!list.isPending && !list.isError && list.rows.length === 0 && (
        <EmptyState
          title={tab === 'following' ? 'Nothing from people you follow' : 'No diets yet'}
          text={
            list.followsNobody
              ? 'Follow trainers and dietitians to see their diets here.'
              : 'Try another diet type.'
          }
        />
      )}
      <ul aria-label="Diet list" className="flex flex-col gap-2">
        {list.rows.map((d) => (
          <li key={d.id}>
            <DietCard diet={d} hideKcal={hideKcal} />
          </li>
        ))}
      </ul>
      {list.hasNextPage && (
        <Button
          variant="secondary"
          loading={list.isFetchingNextPage}
          onClick={() => void list.fetchNextPage()}
        >
          Load more
        </Button>
      )}
      <Disclaimer />
    </main>
  );
}
