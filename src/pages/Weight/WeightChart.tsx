import { useEffect, useRef, useState } from 'react';
import uPlot from 'uplot';
import 'uplot/dist/uPlot.min.css';
import type { ChartData } from '../../hooks/useWeights';

const PRIMARY = '#22C55E';

function prefersDark(): boolean {
  try {
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
  } catch {
    return false;
  }
}

export function WeightChart({ data }: { data: ChartData }) {
  const box = useRef<HTMLDivElement>(null);
  const [dark, setDark] = useState(prefersDark);

  useEffect(() => {
    let mq: MediaQueryList;
    try {
      mq = window.matchMedia('(prefers-color-scheme: dark)');
    } catch {
      return;
    }
    const on = () => setDark(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ink = dark ? '#8B98A5' : '#5B6774';
    const grid = dark ? '#243040' : '#E3E8ED';
    const plot = new uPlot(
      {
        width: Math.max(el.clientWidth, 200),
        height: 220,
        legend: { show: false },
        cursor: { show: false },
        // x values are 12:00 UTC of a user-local date: render them in UTC so the day never shifts.
        tzDate: (ts) => uPlot.tzDate(new Date(ts * 1000), 'Etc/UTC'),
        scales: { y: { range: (_u, min, max) => [Math.floor(min - 0.5), Math.ceil(max + 0.5)] } },
        axes: [
          { stroke: ink, grid: { stroke: grid, width: 1 }, ticks: { stroke: grid } },
          { stroke: ink, grid: { stroke: grid, width: 1 }, ticks: { stroke: grid }, size: 44 },
        ],
        series: [
          {},
          {
            label: 'Weigh-in',
            stroke: ink,
            width: 0,
            paths: () => null,
            points: { show: true, size: 6, fill: ink, stroke: ink },
            spanGaps: false,
          },
          { label: 'Trend', stroke: PRIMARY, width: 2.5, points: { show: false }, spanGaps: true },
        ],
      },
      [data.xs, data.raw, data.trend],
      el,
    );
    const ro = new ResizeObserver(() =>
      plot.setSize({ width: Math.max(el.clientWidth, 200), height: 220 }),
    );
    ro.observe(el);
    return () => {
      ro.disconnect();
      plot.destroy();
    };
  }, [data, dark]);

  return (
    <div>
      <div
        ref={box}
        role="img"
        aria-label="Weight chart: dots are weigh-ins, the green line is the trend"
        data-testid="weight-chart"
        className="w-full overflow-hidden"
      />
      <p className="mt-1 text-xs text-muted dark:text-muted-dark">
        Dots: weigh-ins. Green line: trend.
      </p>
    </div>
  );
}
