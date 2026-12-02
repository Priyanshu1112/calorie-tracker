import { describe, expect, it } from 'vitest';
import { emaTrend, regressionSlopePerDay } from '../trend';

describe('emaTrend', () => {
  it('carries the trend forward over a 3-day gap', () => {
    const out = emaTrend(
      [
        { date: '2026-03-01', kg: 70 },
        { date: '2026-03-02', kg: 71 },
        { date: '2026-03-06', kg: 72 },
      ],
      '2026-03-01',
      '2026-03-06',
    );
    expect(out.map((p) => p.date)).toEqual([
      '2026-03-01',
      '2026-03-02',
      '2026-03-03',
      '2026-03-04',
      '2026-03-05',
      '2026-03-06',
    ]);
    expect(out[0]?.trend).toBe(70);
    expect(out[1]?.trend).toBeCloseTo(70.15, 9);
    expect(out[2]?.trend).toBe(out[1]?.trend);
    expect(out[3]?.trend).toBe(out[1]?.trend);
    expect(out[4]?.trend).toBe(out[1]?.trend);
    expect(out[5]?.trend).toBeCloseTo(70.15 + 0.15 * (72 - 70.15), 9);
  });
  it('starts at the first weigh-in on or after fromDate', () => {
    const out = emaTrend(
      [
        { date: '2026-02-27', kg: 90 },
        { date: '2026-03-03', kg: 70 },
      ],
      '2026-03-01',
      '2026-03-04',
    );
    expect(out[0]).toEqual({ date: '2026-03-03', trend: 70 });
    expect(out).toHaveLength(2);
  });
  it('returns an empty array when there are no weigh-ins in range', () => {
    expect(emaTrend([], '2026-03-01', '2026-03-05')).toEqual([]);
  });
});

describe('regressionSlopePerDay', () => {
  it('kg = 65 + 0.05 x day gives 0.05', () => {
    const pts = [0, 1, 2, 4, 7, 10].map((d) => ({
      date: `2026-03-${String(d + 1).padStart(2, '0')}`,
      kg: 65 + 0.05 * d,
    }));
    expect(Math.abs((regressionSlopePerDay(pts) as number) - 0.05)).toBeLessThan(1e-9);
  });
  it('one point returns null', () => {
    expect(regressionSlopePerDay([{ date: '2026-03-01', kg: 65 }])).toBeNull();
  });
  it('flat weight gives 0 and empty gives null', () => {
    expect(
      regressionSlopePerDay([
        { date: '2026-03-01', kg: 65 },
        { date: '2026-03-05', kg: 65 },
      ]),
    ).toBe(0);
    expect(regressionSlopePerDay([])).toBeNull();
  });
});
