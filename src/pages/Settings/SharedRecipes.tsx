import { useState } from 'react';
import { Link } from 'react-router-dom';
import { BottomSheet } from '../../components/BottomSheet';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { useToast } from '../../components/Toast';
import type { CommunityDish } from '../../api/community';
import {
  useCommunityMutations,
  useMyDishes,
  useMyPublicProfile,
} from '../../hooks/useCommunityDish';
import { communityLabel } from '../../lib/community';
import { DisplayNameSheet } from '../Community/DisplayNameSheet';

export const UNSHARE_TEXT =
  'Unsharing hides it for everyone. People who copied it keep their copy.';

/** Settings card: public display name and the recipes the user shared, each with Unshare. */
export default function SharedRecipes() {
  const toast = useToast();
  const profile = useMyPublicProfile();
  const dishes = useMyDishes();
  const { unshare } = useCommunityMutations();
  const [editName, setEditName] = useState(false);
  const [confirm, setConfirm] = useState<CommunityDish | null>(null);
  const name = profile.data?.display_name ?? null;

  return (
    <Card aria-label="Community" role="region" className="flex flex-col gap-3">
      <h2 className="text-xl font-semibold">Community</h2>
      <div className="flex items-center justify-between gap-2">
        <span className="min-w-0 truncate">
          Display name: {name ?? <span className="text-muted dark:text-muted-dark">not set</span>}
        </span>
        <Button variant="secondary" onClick={() => setEditName(true)}>
          {name ? 'Edit' : 'Set name'}
        </Button>
      </div>
      <h3 className="text-base font-semibold">My shared recipes</h3>
      {dishes.isError && (
        <p className="text-sm text-danger">Couldn't load. Check internet and refresh.</p>
      )}
      {dishes.data && dishes.data.length === 0 && (
        <p className="text-sm text-muted dark:text-muted-dark">
          Recipes you share show up here. Share from Foods, My recipes.
        </p>
      )}
      <ul aria-label="My shared recipes">
        {(dishes.data ?? []).map((d) => (
          <li
            key={d.id}
            className="flex items-center justify-between gap-2 border-t border-muted/20 py-1 first:border-t-0"
          >
            <Link
              to={`/community/${d.id}`}
              className="flex min-h-[44px] min-w-0 flex-1 flex-col justify-center underline"
            >
              <span className="truncate">{d.name}</span>
              <span className="text-xs text-muted no-underline dark:text-muted-dark">
                {communityLabel(d)}
                {d.hidden ? ' · Hidden pending review' : ''}
              </span>
            </Link>
            <Button
              variant="ghost"
              aria-label={`Unshare ${d.name}`}
              needsInternet
              onClick={() => setConfirm(d)}
            >
              Unshare
            </Button>
          </li>
        ))}
      </ul>
      <DisplayNameSheet
        open={editName}
        initial={name ?? ''}
        onClose={() => setEditName(false)}
        onSaved={() => setEditName(false)}
      />
      <BottomSheet
        open={confirm !== null}
        onClose={() => setConfirm(null)}
        title={confirm ? `Unshare ${confirm.name}?` : 'Unshare'}
      >
        <div className="flex flex-col gap-3">
          <p>{UNSHARE_TEXT}</p>
          <Button
            needsInternet
            loading={unshare.isPending}
            onClick={() => {
              if (!confirm) return;
              unshare.mutate(confirm.id, {
                onSuccess: () => {
                  toast.show('Unshared', 'success');
                  setConfirm(null);
                },
                onError: () =>
                  toast.show("Couldn't unshare. Check internet and try again.", 'error'),
              });
            }}
          >
            Unshare
          </Button>
          <Button variant="ghost" onClick={() => setConfirm(null)}>
            Cancel
          </Button>
        </div>
      </BottomSheet>
    </Card>
  );
}
