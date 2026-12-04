import { Link } from 'react-router-dom';
import type { CommunityDish } from '../../api/community';
import { useOnline } from '../../hooks/useOnline';
import { ESTIMATED_LABEL, accuracyText, communityLabel } from '../../lib/community';

/**
 * "Community" section of food search: shown BELOW all other results, max 10, never ticked.
 * Calories are hidden for users who must not see them (same hideKcal rule as the rest of the app).
 */
export function CommunityResults({
  dishes,
  hideKcal,
  disabled,
  onPick,
}: {
  dishes: readonly CommunityDish[];
  hideKcal: boolean;
  disabled: boolean;
  onPick: (dish: CommunityDish) => void;
}) {
  const online = useOnline();
  if (!online) {
    return (
      <section aria-label="Community" className="flex flex-col gap-1">
        <h3 className="text-sm font-semibold">Community</h3>
        <p className="text-sm text-muted dark:text-muted-dark">
          Needs internet to search community dishes.
        </p>
      </section>
    );
  }
  if (dishes.length === 0) return null;
  return (
    <section aria-label="Community" className="flex flex-col gap-1">
      <h3 className="text-sm font-semibold">Community</h3>
      <ul aria-label="Community results" className="flex flex-col gap-1">
        {dishes.map((d) => (
          <li key={d.id} className="flex items-center">
            <button
              type="button"
              disabled={disabled}
              onClick={() => onPick(d)}
              className="flex min-h-[44px] min-w-0 flex-1 items-center justify-between gap-2 rounded-card px-3 py-2 text-left hover:bg-surface focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary disabled:opacity-50 dark:hover:bg-surface-dark"
            >
              <span className="flex min-w-0 flex-col">
                <span>{d.name}</span>
                <span className="text-xs text-muted dark:text-muted-dark">{communityLabel(d)}</span>
                <span className="text-xs text-muted dark:text-muted-dark">
                  {ESTIMATED_LABEL} · {accuracyText(d)}
                </span>
              </span>
              {!hideKcal && (
                <span className="whitespace-nowrap text-sm tabular-nums text-muted dark:text-muted-dark">
                  {Math.round(d.kcal_100g)} kcal/100 g
                </span>
              )}
            </button>
            <Link
              to={`/community/${d.id}`}
              aria-label={`Details of ${d.name}`}
              className="inline-flex h-11 shrink-0 items-center rounded-card px-2 text-sm underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
            >
              Details
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
