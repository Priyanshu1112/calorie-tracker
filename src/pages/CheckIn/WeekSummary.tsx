import { Card } from '../../components/Card';

export interface WeekSummaryProps {
  /** kg per week (least-squares trend); null when not enough weigh-ins. */
  trendKg: number | null;
  /** Average kcal over complete days; null when unknown or hidden. */
  avgIntake: number | null;
  completeDays: number;
  weighIns: number;
}

function formatTrend(kg: number): string {
  const r = Math.round(kg * 10) / 10;
  const sign = r > 0 ? '+' : r < 0 ? '-' : '';
  return `${sign}${Math.abs(r).toFixed(1)} kg`;
}

export function WeekSummary({ trendKg, avgIntake, completeDays, weighIns }: WeekSummaryProps) {
  const rows: [string, string][] = [
    ['Trend change', trendKg === null ? 'Not enough data' : formatTrend(trendKg)],
    ...(avgIntake === null
      ? []
      : ([['Average intake', `${Math.round(avgIntake)} kcal`]] as [string, string][])),
    ['Days complete', `${completeDays}/7`],
    ['Weigh-ins', `${weighIns}/7`],
  ];
  return (
    <Card data-testid="week-summary">
      <h2 className="mb-2 text-xl">Last week</h2>
      <dl className="grid grid-cols-2 gap-y-2">
        {rows.map(([k, v]) => (
          <div key={k} className="contents">
            <dt className="text-sm text-muted dark:text-muted-dark">{k}</dt>
            <dd className="text-right tabular-nums">{v}</dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}
