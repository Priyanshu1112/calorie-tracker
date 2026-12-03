// Bump CONSENT_VERSION whenever any legal text changes; everyone is then asked to consent again.
export const CONSENT_VERSION = '2026-12-v4';
export const LEGAL_UPDATED = '4 December 2026';
export const DRAFT_BANNER = 'Draft — not reviewed by a lawyer';
// Grievance contact until the Author provides an email address.
export const GRIEVANCE_URL = 'https://github.com/Priyanshu1112/calorie-tracker/issues';

// True when the stored consent is missing or was given for older legal text.
export function needsConsent(storedVersion: string | null | undefined): boolean {
  return storedVersion !== CONSENT_VERSION;
}
