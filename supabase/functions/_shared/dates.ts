// Date utilities. Dates are user-local 'YYYY-MM-DD' strings; never derive a day from UTC.
// Plain TypeScript only (shared by the web app and Deno Edge Functions).

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const MS_PER_DAY = 86_400_000;

function pad(n: number, width: number): string {
  return String(n).padStart(width, '0');
}

function format(ms: number): string {
  const d = new Date(ms);
  return `${pad(d.getUTCFullYear(), 4)}-${pad(d.getUTCMonth() + 1, 2)}-${pad(d.getUTCDate(), 2)}`;
}

/** Parses a valid date string to [year, month, day]; throws RangeError otherwise. */
function parts(s: string): [number, number, number] {
  const m = DATE_RE.exec(s);
  if (!m || !isValidDateString(s)) {
    throw new RangeError(`Invalid date string: ${s}`);
  }
  return [Number(m[1]), Number(m[2]), Number(m[3])];
}

/** UTC-noon timestamp for a valid date string (never local midnight, so DST/TZ cannot shift the day). */
function noonUtc(s: string): number {
  const [y, mo, d] = parts(s);
  const date = new Date(0);
  date.setUTCFullYear(y, mo - 1, d);
  date.setUTCHours(12, 0, 0, 0);
  return date.getTime();
}

/** True for a real calendar date written exactly as 'YYYY-MM-DD'. */
export function isValidDateString(s: string): boolean {
  const m = DATE_RE.exec(s);
  if (!m) return false;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  if (mo < 1 || mo > 12 || d < 1) return false;
  const probe = new Date(0);
  probe.setUTCFullYear(y, mo - 1, d);
  return probe.getUTCFullYear() === y && probe.getUTCMonth() === mo - 1 && probe.getUTCDate() === d;
}

/** Today's date ('YYYY-MM-DD') in an IANA timezone. Throws RangeError for an unknown timezone. */
export function localToday(tz: string, now: Date = new Date()): string {
  const fmt = new Intl.DateTimeFormat('en-US', {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  const get = (type: string): string => fmt.formatToParts(now).find((p) => p.type === type)?.value ?? '';
  return `${pad(Number(get('year')), 4)}-${get('month')}-${get('day')}`;
}

/** Adds n (may be negative) calendar days using UTC-noon arithmetic. */
export function addDays(date: string, n: number): string {
  if (!Number.isInteger(n)) throw new RangeError(`n must be an integer: ${n}`);
  return format(noonUtc(date) + n * MS_PER_DAY);
}

/** Whole days from a to b (positive when b is later than a). */
export function daysBetween(a: string, b: string): number {
  return Math.round((noonUtc(b) - noonUtc(a)) / MS_PER_DAY);
}

/** The Monday on or before the given date (ISO 8601 week start). */
export function weekStartMonday(date: string): string {
  const dow = new Date(noonUtc(date)).getUTCDay(); // 0 = Sunday
  return addDays(date, -((dow + 6) % 7));
}

/** Full years of age on `date`. A leap-day (29 Feb) birthday counts from 1 Mar in non-leap years. */
export function ageOn(dob: string, date: string): number {
  const [by, bm, bd] = parts(dob);
  const [y, m, d] = parts(date);
  let age = y - by;
  if (m < bm || (m === bm && d < bd)) age -= 1;
  return age;
}
