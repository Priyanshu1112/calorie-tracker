import { useEffect, useRef } from 'react';
import uPlot from 'uplot';
import 'uplot/dist/uPlot.min.css';
import type { ChartData } from '../../hooks/useWeights';

const PRIMARY = '#22C55E';

// The app is dark-only (html.dark), so the chart always uses the dark palette.
const INK = '#8B98A5';
const GRID = '#243040';

export function WeightChart({ data }: { data: ChartData }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ink = INK;
    const grid = GRID;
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
  }, [data]);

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
