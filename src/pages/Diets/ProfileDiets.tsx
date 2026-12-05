import { Card } from '../../components/Card';
import { Button } from '../../components/Button';
import { useToast } from '../../components/Toast';
import { postedDietErrorText } from '../../api/postedDiets';
import { useHideKcal } from '../../hooks/useCommunityDish';
import {
  useDietsAccess,
  usePostedDietList,
  usePostedDietMutations,
} from '../../hooks/usePostedDiets';
import { DietCard } from './DietCard';

function List({ name }: { name: string }) {
  const toast = useToast();
  const hideKcal = useHideKcal();
  const list = usePostedDietList({ enabled: true, tab: 'all', dietType: null, authorName: name });
  const { unpublish } = usePostedDietMutations();
  return (
    <>
      {list.isError && (
        <p className="text-sm text-danger">Couldn't load diets. Check internet and refresh.</p>
      )}
      {!list.isPending && !list.isError && list.rows.length === 0 && (
        <p className="text-sm text-muted dark:text-muted-dark">No diets posted.</p>
      )}
      <ul aria-label="Posted diets" className="flex flex-col gap-2">
        {list.rows.map((d) => (
          <li key={d.id} className="flex flex-col gap-1">
            <DietCard diet={d} hideKcal={hideKcal} />
            {d.is_mine && (
              <Button
                variant="ghost"
                needsInternet
                aria-label={`Unpublish ${d.title}`}
                loading={unpublish.isPending}
                onClick={() =>
                  unpublish.mutate(d.id, {
                    onSuccess: () => toast.show('Plan unpublished', 'success'),
                    onError: (err) => toast.show(postedDietErrorText(err), 'error'),
                  })
                }
              >
                Unpublish
              </Button>
            )}
          </li>
        ))}
      </ul>
    </>
  );
}

/** Diets by this author on their profile. Nothing at all for a safety-flagged viewer. */
export function DietsSection({ name, role }: { name: string; role: string }) {
  const access = useDietsAccess();
  if (access !== 'ok' || role === 'user') return null;
  return (
    <Card className="flex flex-col gap-2" role="region" aria-label="Diets">
      <h2 className="text-xl font-semibold">Diets</h2>
      <List name={name} />
    </Card>
  );
}
