import { useState } from 'react';
import { Link } from 'react-router-dom';
import { BottomSheet } from '../../components/BottomSheet';
import { Button } from '../../components/Button';
import { useToast } from '../../components/Toast';
import { communityErrorCode } from '../../api/community';
import type { CommunityError } from '../../api/community';
import type { Recipe } from '../../api/recipes';
import {
  findDuplicateDishId,
  useCommunityMutations,
  useMyPublicProfile,
} from '../../hooks/useCommunityDish';
import { communityMessage } from '../../lib/community';
import { normalizeDishName } from '../../lib/normalizeDishName';
import { DisplayNameSheet } from '../Community/DisplayNameSheet';

// Copy of consent item g (StepConsent), in plain words.
export const SHARE_EXPLAINER =
  'Sharing makes the recipe name, ingredients and computed nutrition public. Anyone using the app can view, copy and use it. If you delete your account, shared recipes stay but become anonymous.';

function ShareForm({ recipe, onClose }: { recipe: Recipe; onClose: () => void }) {
  const toast = useToast();
  const profile = useMyPublicProfile();
  const { share } = useCommunityMutations();
  const [showName, setShowName] = useState(false);
  const [askName, setAskName] = useState(false);
  const [error, setError] = useState<{ code: CommunityError | null; dishId: string | null } | null>(
    null,
  );

  const displayName = profile.data?.display_name ?? null;

  const run = () => {
    setError(null);
    share.mutate(
      { recipeId: recipe.id, showAuthor: showName },
      {
        onSuccess: () => {
          toast.show('Recipe shared. See it in Settings.', 'success');
          onClose();
        },
        onError: (err) => {
          const code = communityErrorCode(err.message);
          if (code === 'DUPLICATE') {
            void findDuplicateDishId(normalizeDishName(recipe.name)).then((dishId) =>
              setError({ code, dishId }),
            );
          } else {
            setError({ code, dishId: null });
          }
        },
      },
    );
  };

  const onShare = () => {
    if (showName && displayName === null) setAskName(true);
    else run();
  };

  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm">{SHARE_EXPLAINER}</p>
      <fieldset className="flex flex-col gap-1">
        <legend className="mb-1 text-sm">Credit</legend>
        <label className="flex min-h-[44px] items-center gap-3">
          <input
            type="radio"
            name="share-credit"
            className="h-5 w-5 accent-primary"
            checked={!showName}
            onChange={() => setShowName(false)}
          />
          <span>Share anonymously</span>
        </label>
        <label className="flex min-h-[44px] items-center gap-3">
          <input
            type="radio"
            name="share-credit"
            className="h-5 w-5 accent-primary"
            checked={showName}
            onChange={() => setShowName(true)}
          />
          <span>Show my display name{displayName ? ` (${displayName})` : ''}</span>
        </label>
      </fieldset>
      {error && (
        <p role="alert" className="text-sm text-danger">
          {communityMessage(error.code, 'share')}{' '}
          {error.dishId && (
            <Link to={`/community/${error.dishId}`} className="underline" onClick={onClose}>
              Open it
            </Link>
          )}
        </p>
      )}
      <Button needsInternet loading={share.isPending || profile.isPending} onClick={onShare}>
        Share recipe
      </Button>
      <DisplayNameSheet
        open={askName}
        onClose={() => setAskName(false)}
        onSaved={() => {
          setAskName(false);
          run();
        }}
      />
    </div>
  );
}

/** Share a recipe with the community, credited by name or anonymous (default anonymous). */
export function ShareRecipeSheet({
  recipe,
  onClose,
}: {
  recipe: Recipe | null;
  onClose: () => void;
}) {
  return (
    <BottomSheet
      open={recipe !== null}
      onClose={onClose}
      title={recipe ? `Share ${recipe.name}` : 'Share recipe'}
    >
      {recipe && <ShareForm recipe={recipe} onClose={onClose} />}
    </BottomSheet>
  );
}
