// Bump CONSENT_VERSION whenever any legal text changes; everyone is then asked to consent again.
export const CONSENT_VERSION = '2026-12-v6';
export const LEGAL_UPDATED = '5 December 2026';
export const DRAFT_BANNER = 'Draft — not reviewed by a lawyer';
// Grievance contact until the Author provides an email address.
export const GRIEVANCE_URL = 'https://github.com/Priyanshu1112/calorie-tracker/issues';

// True when the stored consent is missing or was given for older legal text.
export function needsConsent(storedVersion: string | null | undefined): boolean {
  return storedVersion !== CONSENT_VERSION;
}

// Parses '2026-12-v5' into [year, month, number]; null when the format is wrong.
function parseConsentVersion(version: string): [number, number, number] | null {
  const m = /^(\d{4})-(\d{2})-v(\d+)$/.exec(version);
  return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null;
}

// Numeric comparison of consent versions: negative when a < b, 0 when equal, positive when a > b,
// NaN when either is unparseable. Plain string comparison is wrong ('2026-12-v10' < '2026-12-v5').
export function compareConsentVersions(a: string, b: string): number {
  const pa = parseConsentVersion(a);
  const pb = parseConsentVersion(b);
  if (!pa || !pb) return Number.NaN;
  return pa[0] - pb[0] || pa[1] - pb[1] || pa[2] - pb[2];
}

// True when `stored` is at least `minimum` (false when missing or unparseable).
export function consentAtLeast(stored: string | null | undefined, minimum: string): boolean {
  return compareConsentVersions(stored ?? '', minimum) >= 0;
}
