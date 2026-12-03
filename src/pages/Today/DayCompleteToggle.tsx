import { useToast } from '../../components/Toast';
import { useDayComplete, useSetDayComplete } from '../../hooks/useDayStatus';

const SAVE_ERROR = "Couldn't save. Check internet and try again.";

/**
 * "Day complete" switch: the user says they logged everything for this date.
 * Always the plain switch, also in Anime mode: <sakuga-toggle> reserves ~89 px above itself, which
 * misaligns this row at 360 px, and its chunk is ~357 kB gzip.
 */
export function DayCompleteToggle({ date }: { date: string }) {
  const toast = useToast();
  const status = useDayComplete(date);
  const set = useSetDayComplete(date);
  const complete = status.data ?? false;

  return (
    <label className="flex min-h-[44px] items-center justify-between gap-3 rounded-card bg-surface px-4 dark:bg-surface-dark">
      <span>Day complete</span>
      <input
        type="checkbox"
        role="switch"
        className="h-6 w-6 accent-primary"
        checked={complete}
        disabled={status.isPending}
        onChange={(e) =>
          set.mutate(e.target.checked, {
            onError: () => toast.show(SAVE_ERROR, 'error'),
          })
        }
      />
    </label>
  );
}
