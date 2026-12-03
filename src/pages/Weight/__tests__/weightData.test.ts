import { describe, expect, it } from 'vitest';
import {
  buildChartData,
  dateToSec,
  formatWeeklyTrend,
  parseKg,
  weeklyTrendKg,
} from '../../../hooks/useWeights';

describe('buildChartData', () => {
  const w = [
    { date: '2026-03-01', kg: 70 },
    { date: '2026-03-02', kg: 71 },
    { date: '2026-03-04', kg: 72 },
  ];
  it('maps one column per day with raw dots and an EMA trend carried over gaps', () => {
    const d = buildChartData(w, 4, '2026-03-04');
    expect(d.dates).toEqual(['2026-03-01', '2026-03-02', '2026-03-03', '2026-03-04']);
    expect(d.xs[0]).toBe(dateToSec('2026-03-01'));
    expect(d.xs[1]! - d.xs[0]!).toBe(86400);
    expect(d.raw).toEqual([70, 71, null, 72]);
    expect(d.trend[0]).toBe(70);
    expect(d.trend[1]).toBeCloseTo(70.15, 9);
    expect(d.trend[2]).toBeCloseTo(70.15, 9);
    expect(d.trend[3]).toBeCloseTo(70.15 + 0.15 * (72 - 70.15), 9);
  });
  it('has null before the first weigh-in and for no data', () => {
    const d = buildChartData(w, 5, '2026-03-04');
    expect(d.raw[0]).toBeNull();
    expect(d.trend[0]).toBeNull();
    const none = buildChartData([], 3, '2026-03-04');
    expect(none.raw).toEqual([null, null, null]);
    expect(none.trend).toEqual([null, null, null]);
  });
  it('drops weigh-ins outside the window from the dots but keeps them in the trend', () => {
    const d = buildChartData([{ date: '2026-02-20', kg: 80 }, ...w], 2, '2026-03-04');
    expect(d.raw).toEqual([null, 72]);
    expect(d.trend[0]!).toBeGreaterThan(70.5);
  });
});

describe('weeklyTrendKg', () => {
  const rising = Array.from({ length: 6 }, (_, i) => ({
    date: `2026-03-0${i + 1}`,
    kg: 70 + i * 0.1,
  }));
  it('is slope x 7 over the last 14 days (0.1 kg/day -> 0.7 kg/week)', () => {
    expect(weeklyTrendKg(rising, '2026-03-06')).toBeCloseTo(0.7, 9);
  });
  it('is hidden with fewer than 6 weigh-ins', () => {
    expect(weeklyTrendKg(rising.slice(0, 5), '2026-03-06')).toBeNull();
  });
  it('ignores weigh-ins older than 14 days', () => {
    expect(weeklyTrendKg(rising, '2026-03-30')).toBeNull();
  });
});

describe('formatWeeklyTrend / parseKg', () => {
  it('formats with sign and 1 decimal', () => {
    expect(formatWeeklyTrend(0.34)).toBe('+0.3 kg/week');
    expect(formatWeeklyTrend(-0.66)).toBe('-0.7 kg/week');
    expect(formatWeeklyTrend(0.01)).toBe('0.0 kg/week');
  });
  it('accepts 25-300 and rounds to 1 decimal', () => {
    expect(parseKg('72.46')).toBe(72.5);
    expect(parseKg('25')).toBe(25);
    expect(parseKg('300')).toBe(300);
  });
  it('rejects out of range and non-numbers', () => {
    expect(parseKg('24.9')).toBeNull();
    expect(parseKg('300.1')).toBeNull();
    expect(parseKg('')).toBeNull();
    expect(parseKg('abc')).toBeNull();
  });
});
