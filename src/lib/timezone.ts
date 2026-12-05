// Legacy IANA zone names some browsers still report, mapped to their current canonical names
// (IANA tz database "backward" file). Both resolve to the same offset; this is display-only polish.
const LEGACY_ZONES: Readonly<Record<string, string>> = {
  'Asia/Calcutta': 'Asia/Kolkata',
  'Asia/Katmandu': 'Asia/Kathmandu',
  'Asia/Saigon': 'Asia/Ho_Chi_Minh',
  'Asia/Rangoon': 'Asia/Yangon',
  'Europe/Kiev': 'Europe/Kyiv',
};

/** Returns the current canonical IANA name for a (possibly legacy) zone name. */
export function canonicalTimezone(tz: string): string {
  return LEGACY_ZONES[tz] ?? tz;
}
