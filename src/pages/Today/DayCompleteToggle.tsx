import { useEffect, useRef } from 'react';
import { useSakuga } from '../../anime/AnimeContext';
import { useToast } from '../../components/Toast';
import { useDayComplete, useSetDayComplete } from '../../hooks/useDayStatus';
import type { SakugaToggleElement } from '../../vendor/sakuga-vfx/sakuga.d.ts';

const SAVE_ERROR = "Couldn't save. Check internet and try again.";

/** "Day complete" switch: the user says they logged everything for this date. */
export function DayCompleteToggle({ date }: { date: string }) {
  const toast = useToast();
  const status = useDayComplete(date);
  const set = useSetDayComplete(date);
  const complete = status.data ?? false;
  const anime = useSakuga();
  const ref = useRef<SakugaToggleElement>(null);

  useEffect(() => {
    // From code the element jumps to the state with no animation; only a person flipping it plays it.
    if (ref.current && ref.current.checked !== complete) ref.current.checked = complete;
  }, [complete, anime]);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const onChange = () =>
      set.mutate(el.checked, { onError: () => toast.show(SAVE_ERROR, 'error') });
    el.addEventListener('change', onChange);
    return () => el.removeEventListener('change', onChange);
  }, [anime, set, toast]);

  useEffect(() => {
    if (ref.current) ref.current.disabled = status.isPending;
  }, [anime, status.isPending]);

  if (anime) {
    return (
      <div className="flex min-h-[44px] items-center justify-between gap-3 rounded-card bg-surface px-4 dark:bg-surface-dark">
        <span>Day complete</span>
        <sakuga-toggle ref={ref} label="Day complete" />
      </div>
    );
  }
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
