import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { listMeasurements, upsertMeasurement } from '../api/measurements';
import type { Measurement, MeasurementInput } from '../api/measurements';
import { listWeights, softDeleteWeight, upsertWeight } from '../api/weights';
import type { Weight } from '../api/weights';
import { addDays } from '../lib/dates';
import { emaTrend, regressionSlopePerDay } from '../lib/trend';

export const MIN_KG = 25;
export const MAX_KG = 300;
// Fetch window is always 90 days; the 30-day view is a slice of it.
export const FETCH_DAYS = 90;
// PLAN.md / task card: trend shown only with >= 6 weigh-ins in the last 14 days.
const TREND_MIN_WEIGH_INS = 6;
const TREND_WINDOW_DAYS = 14;

export interface ChartData {
  /** user-local 'YYYY-MM-DD' for each x. */
  dates: string[];
  /** x: seconds since epoch at 12:00 UTC of each date. */
  xs: number[];
  /** raw weigh-in kg, null on days without one. */
  raw: (number | null)[];
  /** EMA trend kg (fitness-science, alpha 0.15), carried forward over gaps. */
  trend: (number | null)[];
}

/** Seconds since epoch at 12:00 UTC for a 'YYYY-MM-DD' string (no Date parsing of the string). */
export function dateToSec(date: string): number {
  const [y, m, d] = date.split('-').map(Number);
  const probe = new Date(0);
  probe.setUTCFullYear(y as number, (m as number) - 1, d);
  probe.setUTCHours(12, 0, 0, 0);
  return probe.getTime() / 1000;
}

/**
 * Maps weigh-ins to uPlot columns for the last `days` days ending at `today`.
 * The EMA is run over all given weigh-ins so the trend line is not reset at the window start.
 */
export function buildChartData(
  weighIns: { date: string; kg: number }[],
  days: number,
  today: string,
): ChartData {
  const from = addDays(today, -(days - 1));
  const all = emaTrend(weighIns, '0000-01-01', today);
  const trendByDate = new Map(all.map((p) => [p.date, p.trend]));
  const rawByDate = new Map<string, number>();
  for (const w of weighIns) if (w.date >= from && w.date <= today) rawByDate.set(w.date, w.kg);
  const dates: string[] = [];
  const xs: number[] = [];
  const raw: (number | null)[] = [];
  const trend: (number | null)[] = [];
  for (let i = 0; i < days; i++) {
    const date = addDays(from, i);
    dates.push(date);
    xs.push(dateToSec(date));
    raw.push(rawByDate.get(date) ?? null);
    trend.push(trendByDate.get(date) ?? null);
  }
  return { dates, xs, raw, trend };
}

/**
 * Weekly change in kg = least-squares slope of the last 14 days of raw weigh-ins x 7
 * (fitness-science weekly_change). Null with fewer than 6 weigh-ins.
 */
export function weeklyTrendKg(
  weighIns: { date: string; kg: number }[],
  today: string,
): number | null {
  const from = addDays(today, -(TREND_WINDOW_DAYS - 1));
  const pts = weighIns.filter((w) => w.date >= from && w.date <= today);
  if (pts.length < TREND_MIN_WEIGH_INS) return null;
  const slope = regressionSlopePerDay(pts);
  return slope === null ? null : slope * 7;
}

/** "+0.3 kg/week" (1 decimal; a rounded zero has no sign). */
export function formatWeeklyTrend(kgPerWeek: number): string {
  const r = Math.round(kgPerWeek * 10) / 10;
  const sign = r > 0 ? '+' : r < 0 ? '-' : '';
  return `${sign}${Math.abs(r).toFixed(1)} kg/week`;
}

/** Parses a kg string; null when not a number in 25-300. Rounds to 1 decimal. */
export function parseKg(text: string): number | null {
  const n = Number(text.trim());
  if (text.trim() === '' || !Number.isFinite(n) || n < MIN_KG || n > MAX_KG) return null;
  return Math.round(n * 10) / 10;
}

export function useWeights(today: string | null) {
  return useQuery({
    queryKey: ['weights', today],
    enabled: today !== null,
    queryFn: async (): Promise<Weight[]> => {
      const { data, error } = await listWeights(
        addDays(today as string, -(FETCH_DAYS - 1)),
        today as string,
      );
      if (error) throw error;
      const rows: Weight[] = data as Weight[];
      return rows;
    },
  });
}

export function useSaveWeight() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (v: { date: string; kg: number }) => {
      const { error } = await upsertWeight(v.date, v.kg);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['weights'] }),
  });
}

export function useDeleteWeight() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await softDeleteWeight(id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['weights'] }),
  });
}

export function useMeasurement(date: string | null) {
  return useQuery({
    queryKey: ['measurements', date],
    enabled: date !== null,
    queryFn: async (): Promise<Measurement | null> => {
      const { data, error } = await listMeasurements(date as string, date as string);
      if (error) throw error;
      const rows = data as Measurement[];
      return rows[0] ?? null;
    },
  });
}

export function useSaveMeasurement() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (v: MeasurementInput) => {
      const { error } = await upsertMeasurement(v);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['measurements'] }),
  });
}
