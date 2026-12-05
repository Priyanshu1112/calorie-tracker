/**
 * Pure helpers for keeping page UI state in URL search params.
 * Unknown or invalid values fall back to the default, and the default is
 * never written, so clean URLs stay clean.
 */

/** Read an enum value from a raw param; anything not in `allowed` gives `fallback`. */
export function parseEnumParam<T extends string>(
  raw: string | null,
  allowed: readonly T[],
  fallback: T,
): T {
  return raw !== null && (allowed as readonly string[]).includes(raw) ? (raw as T) : fallback;
}

/** Like parseEnumParam, but with no default value: invalid or missing gives null. */
export function parseOptionalEnumParam<T extends string>(
  raw: string | null,
  allowed: readonly T[],
): T | null {
  return raw !== null && (allowed as readonly string[]).includes(raw) ? (raw as T) : null;
}

/**
 * Return a copy of `params` with `key` set to `value`, or removed when the
 * value is null, empty or equal to `defaultValue`.
 */
export function withParam(
  params: URLSearchParams,
  key: string,
  value: string | null,
  defaultValue: string | null = null,
): URLSearchParams {
  const next = new URLSearchParams(params);
  if (value === null || value === '' || value === defaultValue) next.delete(key);
  else next.set(key, value);
  return next;
}
