import { useEffect, useRef, useState } from 'react';
import { Button } from '../../components/Button';

// Rest range 30-300 s (fitness-science; ACSM 2009, Schoenfeld 2016). Step 15 s.
export const REST_MIN_SEC = 30;
export const REST_MAX_SEC = 300;
const STEP_SEC = 15;

const clampTotal = (sec: number) => Math.min(REST_MAX_SEC, Math.max(REST_MIN_SEC, sec));

export function formatClock(totalSec: number): string {
  const s = Math.max(0, totalSec);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export interface RestTimerProps {
  seconds: number;
  onSkip: () => void;
}

// Counts with Date.now() deltas, not ticks, so it stays right after the tab slept.
// The parent remounts it (key) for every new rest.
export function RestTimer({ seconds, onSkip }: RestTimerProps) {
  const [startAt] = useState(() => Date.now());
  const [total, setTotal] = useState(() => clampTotal(seconds));
  const [now, setNow] = useState(() => Date.now());
  const buzzed = useRef(false);

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, []);

  const remaining = Math.max(0, Math.ceil((startAt + total * 1000 - now) / 1000));
  const done = remaining === 0;

  useEffect(() => {
    if (done && !buzzed.current) {
      buzzed.current = true;
      navigator.vibrate?.(200);
    }
  }, [done]);

  const adjust = (delta: number) => {
    setNow(Date.now());
    setTotal((t) => clampTotal(t + delta));
  };

  return (
    <div
      role="timer"
      aria-label="Rest timer"
      className="fixed inset-x-0 bottom-14 z-30 border-t border-muted/30 bg-surface px-3 py-2 text-text dark:bg-surface-dark dark:text-text-dark"
    >
      <div className="mx-auto flex max-w-xl items-center justify-between gap-2">
        <Button
          variant="secondary"
          className="px-2"
          onClick={() => adjust(-STEP_SEC)}
          aria-label="Minus 15 seconds"
        >
          −15 s
        </Button>
        <div className="text-center">
          <p className="text-[28px] font-semibold tabular-nums" aria-live="off">
            {formatClock(remaining)}
          </p>
          <p role="status" className="text-sm text-muted dark:text-muted-dark">
            {done ? 'Rest done' : 'Rest'}
          </p>
        </div>
        <Button
          variant="secondary"
          className="px-2"
          onClick={() => adjust(STEP_SEC)}
          aria-label="Plus 15 seconds"
        >
          +15 s
        </Button>
        <Button variant="ghost" onClick={onSkip}>
          {done ? 'Close' : 'Skip'}
        </Button>
      </div>
    </div>
  );
}
