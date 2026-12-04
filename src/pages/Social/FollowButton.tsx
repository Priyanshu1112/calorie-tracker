import { Button } from '../../components/Button';
import { useToast } from '../../components/Toast';
import { socialMessage } from '../../api/social';
import { useFollowMutation, useIsFollowing } from '../../hooks/useSocial';
import { useSession } from '../../hooks/useSession';

/** Follow / Unfollow. Renders nothing for yourself. */
export function FollowButton({ userId, name }: { userId: string; name: string }) {
  const { session } = useSession();
  const toast = useToast();
  const following = useIsFollowing(userId);
  const mutation = useFollowMutation(userId);
  if (session?.user.id === userId) return null;
  const isF = following.data === true;
  return (
    <Button
      variant={isF ? 'secondary' : 'primary'}
      needsInternet
      loading={mutation.isPending}
      disabled={following.isPending}
      aria-label={`${isF ? 'Unfollow' : 'Follow'} ${name}`}
      onClick={() =>
        mutation.mutate(!isF, {
          onError: (err) => toast.show(socialMessage(err.message), 'error'),
        })
      }
    >
      {isF ? 'Following' : 'Follow'}
    </Button>
  );
}
