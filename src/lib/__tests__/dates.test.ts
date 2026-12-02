import { describe, expect, it } from 'vitest';
import {
  addDays,
  ageOn,
  daysBetween,
  isValidDateString,
  localToday,
  weekStartMonday,
} from '../dates';

describe('localToday', () => {
  it('IST just after midnight is already the next day', () => {
    expect(localToday('Asia/Kolkata', new Date('2026-01-10T19:00:00Z'))).toBe('2026-01-11');
  });
  it('IST 23:30 is still the same day', () => {
    expect(localToday('Asia/Kolkata', new Date('2026-01-10T18:00:00Z'))).toBe('2026-01-10');
  });
  it('America/New_York is behind UTC', () => {
    expect(localToday('America/New_York', new Date('2026-01-10T04:00:00Z'))).toBe('2026-01-09');
    expect(localToday('America/New_York', new Date('2026-07-10T04:00:00Z'))).toBe('2026-07-10');
  });
  it('UTC', () => {
    expect(localToday('UTC', new Date('2026-01-10T23:59:59Z'))).toBe('2026-01-10');
  });
  it('throws on an invalid timezone', () => {
    expect(() => localToday('Not/AZone', new Date('2026-01-10T00:00:00Z'))).toThrow(RangeError);
  });
});

describe('addDays', () => {
  it('crosses month end', () => {
    expect(addDays('2026-01-31', 1)).toBe('2026-02-01');
  });
  it('crosses year end both ways', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2027-01-01', -1)).toBe('2026-12-31');
  });
  it('handles leap day', () => {
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(addDays('2028-02-29', 1)).toBe('2028-03-01');
    expect(addDays('2027-02-28', 1)).toBe('2027-03-01');
  });
  it('zero and large offsets', () => {
    expect(addDays('2026-03-15', 0)).toBe('2026-03-15');
    expect(addDays('2026-01-01', 365)).toBe('2027-01-01');
  });
  it('throws on invalid input', () => {
    expect(() => addDays('2026-02-30', 1)).toThrow(RangeError);
    expect(() => addDays('2026-01-01', 1.5)).toThrow(RangeError);
  });
});

describe('daysBetween', () => {
  it('counts forward, backward and zero', () => {
    expect(daysBetween('2026-01-01', '2026-01-11')).toBe(10);
    expect(daysBetween('2026-01-11', '2026-01-01')).toBe(-10);
    expect(daysBetween('2026-01-01', '2026-01-01')).toBe(0);
  });
  it('spans a leap year', () => {
    expect(daysBetween('2028-01-01', '2029-01-01')).toBe(366);
  });
  it('throws on invalid input', () => {
    expect(() => daysBetween('nope', '2026-01-01')).toThrow(RangeError);
  });
});

describe('weekStartMonday', () => {
  it('Sunday maps to the previous Monday', () => {
    expect(weekStartMonday('2026-01-11')).toBe('2026-01-05');
  });
  it('Monday maps to itself', () => {
    expect(weekStartMonday('2026-01-05')).toBe('2026-01-05');
  });
  it('midweek and across a month boundary', () => {
    expect(weekStartMonday('2026-01-07')).toBe('2026-01-05');
    expect(weekStartMonday('2026-03-01')).toBe('2026-02-23');
  });
  it('throws on invalid input', () => {
    expect(() => weekStartMonday('2026-13-01')).toThrow(RangeError);
  });
});

describe('ageOn', () => {
  it('birthday today counts the new year', () => {
    expect(ageOn('2000-06-15', '2026-06-15')).toBe(26);
  });
  it('day before birthday is one less', () => {
    expect(ageOn('2000-06-15', '2026-06-14')).toBe(25);
  });
  it('leap-day DOB in non-leap and leap years', () => {
    expect(ageOn('2000-02-29', '2027-02-28')).toBe(26);
    expect(ageOn('2000-02-29', '2027-03-01')).toBe(27);
    expect(ageOn('2000-02-29', '2028-02-29')).toBe(28);
  });
  it('same day as birth is zero; throws on invalid input', () => {
    expect(ageOn('2026-01-01', '2026-01-01')).toBe(0);
    expect(() => ageOn('2000-02-30', '2026-01-01')).toThrow(RangeError);
  });
});

describe('isValidDateString', () => {
  it('accepts real dates', () => {
    expect(isValidDateString('2026-01-10')).toBe(true);
    expect(isValidDateString('2028-02-29')).toBe(true);
  });
  it('rejects non-existent dates', () => {
    expect(isValidDateString('2027-02-29')).toBe(false);
    expect(isValidDateString('2026-04-31')).toBe(false);
    expect(isValidDateString('2026-00-10')).toBe(false);
  });
  it('rejects bad formats', () => {
    expect(isValidDateString('2026-1-10')).toBe(false);
    expect(isValidDateString('')).toBe(false);
    expect(isValidDateString('2026-01-10T00:00:00Z')).toBe(false);
  });
});
