export interface NumberStepperProps {
  value: number;
  onChange: (value: number) => void;
  min: number;
  max: number;
  step: number;
  label?: string;
}

const btn =
  'inline-flex h-11 w-11 items-center justify-center rounded-card bg-surface text-xl text-text focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary disabled:opacity-40 dark:bg-surface-dark dark:text-text-dark';

function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n));
}

export function NumberStepper({ value, onChange, min, max, step, label }: NumberStepperProps) {
  // Round to 6 decimals so repeated 0.1 steps do not drift.
  const set = (n: number) => onChange(clamp(Math.round(n * 1e6) / 1e6, min, max));
  return (
    <div role="group" aria-label={label ?? 'Quantity'} className="inline-flex items-center gap-3">
      <button
        type="button"
        aria-label="Decrease"
        className={btn}
        disabled={value <= min}
        onClick={() => set(value - step)}
      >
        −
      </button>
      <span aria-live="polite" className="min-w-[3ch] text-center text-xl tabular-nums">
        {value}
      </span>
      <button
        type="button"
        aria-label="Increase"
        className={btn}
        disabled={value >= max}
        onClick={() => set(value + step)}
      >
        +
      </button>
    </div>
  );
}
