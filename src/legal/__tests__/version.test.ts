import { CONSENT_VERSION, needsConsent } from '../version';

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
  });
  it('uses the agreed version string', () => {
    expect(CONSENT_VERSION).toBe('2026-12-v5');
  });
});
