export interface MacroBarProps {
  label: string;
  value: number;
  max: number;
}

export function MacroBar({ label, value, max }: MacroBarProps) {
  const pct = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0;
  return (
    <div className="flex flex-col gap-1 text-text dark:text-text-dark">
      <div className="flex justify-between text-sm">
        <span>{label}</span>
        <span className="tabular-nums">
          {Math.round(value)} / {Math.round(max)} g
        </span>
      </div>
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={max}
        aria-valuenow={value}
        className="h-2 overflow-hidden rounded-chip bg-muted/30"
      >
        <div className="h-full rounded-chip bg-primary" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}
