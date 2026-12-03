import { useEffect, useRef } from 'react';
import { useSakuga } from '../anime/AnimeContext';
import type { SakugaProgressElement } from '../vendor/sakuga-vfx/sakuga.d.ts';

export interface ProgressRingProps {
  value: number;
  max: number;
  label: string;
  size?: number;
}

// Anime mode: <sakuga-progress> replaces the ring; the number stays as plain text.
function AnimeProgress({
  fraction,
  left,
  label,
}: {
  fraction: number;
  left: number;
  label: string;
}) {
  const ref = useRef<SakugaProgressElement>(null);
  const first = useRef(true);
  useEffect(() => {
    // First paint goes straight to the value; later changes are eased (and ridden by the cloud).
    ref.current?.set(fraction, first.current);
    first.current = false;
  }, [fraction]);
  return (
    <div className="flex flex-col items-center gap-1 text-text dark:text-text-dark">
      <sakuga-progress ref={ref} label={`${left} ${label}`} />
      <span className="text-3xl tabular-nums">{left}</span>
      <span className="text-sm text-muted dark:text-muted-dark">{label}</span>
    </div>
  );
}

export function ProgressRing({ value, max, label, size = 160 }: ProgressRingProps) {
  const anime = useSakuga();
  const stroke = 12;
  const r = (size - stroke) / 2;
  const circumference = 2 * Math.PI * r;
  const fraction = max > 0 ? Math.min(1, Math.max(0, value / max)) : 0;
  const left = Math.round(max - value);
  const over = value > max;
  if (anime) return <AnimeProgress fraction={fraction} left={left} label={label} />;
  return (
    <div
      className="relative inline-flex items-center justify-center"
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} role="img" aria-label={`${left} ${label}`}>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          strokeWidth={stroke}
          className="stroke-muted/30"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - fraction)}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
          className={over ? 'stroke-warn' : 'stroke-primary'}
        />
      </svg>
      <div className="absolute flex flex-col items-center text-text dark:text-text-dark">
        <span className="text-3xl tabular-nums">{left}</span>
        <span className="text-sm text-muted dark:text-muted-dark">{label}</span>
      </div>
    </div>
  );
}
