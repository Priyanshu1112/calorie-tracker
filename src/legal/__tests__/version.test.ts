import { CONSENT_VERSION, compareConsentVersions, consentAtLeast, needsConsent } from '../version';

describe('needsConsent', () => {
  it('is false for the current version', () => {
    expect(needsConsent(CONSENT_VERSION)).toBe(false);
  });
  it('is true for an older version', () => {
    expect(needsConsent('2020-01-v0')).toBe(true);
  });
  it('is true when nothing is stored', () => {
    expect(needsConsent(null)).toBe(true);
    expect(needsConsent(undefined)).toBe(true);
    expect(needsConsent('')).toBe(true);
  });
  it('asks again for the previous versions', () => {
    expect(needsConsent('2026-12-v1')).toBe(true);
    expect(needsConsent('2026-12-v2')).toBe(true);
    expect(needsConsent('2026-12-v4')).toBe(true);
    expect(needsConsent('2026-12-v5')).toBe(true);
  });
  it('uses the agreed version string', () => {
    expect(CONSENT_VERSION).toBe('2026-12-v6');
  });
});

describe('compareConsentVersions', () => {
  it('orders v10 above v5 (numeric, not lexical)', () => {
    expect(compareConsentVersions('2026-12-v10', '2026-12-v5')).toBeGreaterThan(0);
    expect(compareConsentVersions('2026-12-v5', '2026-12-v10')).toBeLessThan(0);
  });
  it('is 0 for equal versions and orders by month and year first', () => {
    expect(compareConsentVersions('2026-12-v5', '2026-12-v5')).toBe(0);
    expect(compareConsentVersions('2027-01-v1', '2026-12-v9')).toBeGreaterThan(0);
    expect(compareConsentVersions('2026-11-v20', '2026-12-v1')).toBeLessThan(0);
  });
  it('is NaN for unparseable input', () => {
    expect(compareConsentVersions('x', '2026-12-v5')).toBeNaN();
  });
});

describe('consentAtLeast', () => {
  it('accepts v10 against a v5 minimum and rejects v4', () => {
    expect(consentAtLeast('2026-12-v10', '2026-12-v5')).toBe(true);
    expect(consentAtLeast('2026-12-v5', '2026-12-v5')).toBe(true);
    expect(consentAtLeast('2026-12-v4', '2026-12-v5')).toBe(false);
  });
  it('rejects missing or garbage', () => {
    expect(consentAtLeast(null, '2026-12-v5')).toBe(false);
    expect(consentAtLeast('garbage', '2026-12-v5')).toBe(false);
  });
});
