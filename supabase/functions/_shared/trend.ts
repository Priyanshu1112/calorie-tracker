// Weight trend maths. Numbers from the fitness-science skill only.
// Plain TypeScript only (shared by the web app and Deno Edge Functions).
import { addDays, daysBetween } from './dates.ts';

export type WeighIn = { date: string; kg: number };

const EMA_ALPHA = 0.15;

/**
 * Exponential moving average trend (fitness-science: t = t_prev + 0.15 * (w - t_prev)).
 * One point per day from the first weigh-in date >= fromDate up to toDate;
 * a day without a weigh-in carries the previous trend forward. If a date has
 * several weigh-ins the last one in the input order is used.
 */
export function emaTrend(
  weighIns: WeighIn[],
  fromDate: string,
  toDate: string,
  alpha: number = EMA_ALPHA,
): { date: string; trend: number }[] {
  const byDate = new Map<string, number>();
  for (const w of weighIns) {
    if (w.date >= fromDate && w.date <= toDate) byDate.set(w.date, w.kg);
  }
  const dates = [...byDate.keys()].sort();
  const first = dates[0];
  if (first === undefined) return [];
  const out: { date: string; trend: number }[] = [];
  let trend = byDate.get(first) as number;
  const span = daysBetween(first, toDate);
  for (let i = 0; i <= span; i++) {
    const date = addDays(first, i);
    const w = byDate.get(date);
    if (i === 0) trend = w ?? trend;
    else if (w !== undefined) trend = trend + alpha * (w - trend);
    out.push({ date, trend });
  }
  return out;
}

/**
 * Least-squares slope of kg per day (ordinary linear regression),
 * x = whole days since the first point. Null with fewer than 2 points
 * or when all points share one date.
 */
export function regressionSlopePerDay(points: WeighIn[]): number | null {
  if (points.length < 2) return null;
  const first = points[0] as WeighIn;
  const xs = points.map((p) => daysBetween(first.date, p.date));
  const n = points.length;
  const meanX = xs.reduce((a, b) => a + b, 0) / n;
  const meanY = points.reduce((a, p) => a + p.kg, 0) / n;
  let sxy = 0;
  let sxx = 0;
  points.forEach((p, i) => {
    const dx = (xs[i] as number) - meanX;
    sxy += dx * (p.kg - meanY);
    sxx += dx * dx;
  });
  return sxx === 0 ? null : sxy / sxx;
}
