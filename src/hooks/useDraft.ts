import { useCallback, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';

/**
 * Form drafts that survive a reload (ui-ux "State survives reload").
 * The draft lives in sessionStorage, keyed by route + form id, so personal or
 * health values never go into the URL. Storage can be blocked (private mode,
 * quota), so every access is wrapped and the form still works without it.
 */
export function draftKey(path: string, formId: string): string {
  return `draft:${path}:${formId}`;
}

function sameShape(a: unknown, b: unknown): boolean {
  if (a === null || b === null) return a === b;
  return typeof a === typeof b && Array.isArray(a) === Array.isArray(b);
}

function readDraft<T>(key: string, initial: T, isValid?: (v: unknown) => v is T): T {
  try {
    const raw = window.sessionStorage.getItem(key);
    if (raw === null) return initial;
    const parsed: unknown = JSON.parse(raw);
    if (isValid) return isValid(parsed) ? parsed : initial;
    // Without a guard, a plain object is merged field by field, keeping only known fields
    // whose type matches the initial value; anything else must have the same type.
    if (
      typeof initial === 'object' &&
      initial !== null &&
      !Array.isArray(initial) &&
      typeof parsed === 'object' &&
      parsed !== null &&
      !Array.isArray(parsed)
    ) {
      const merged: Record<string, unknown> = { ...(initial as Record<string, unknown>) };
      for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
        if (k in merged && sameShape(v, merged[k])) merged[k] = v;
      }
      return merged as T;
    }
    return sameShape(parsed, initial) ? (parsed as T) : initial;
  } catch {
    return initial;
  }
}

function writeDraft(key: string, value: unknown): void {
  try {
    window.sessionStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage blocked or full: the draft just won't survive a reload.
  }
}

/** Remove a saved draft (safe when storage is blocked). */
export function removeDraft(key: string): void {
  try {
    window.sessionStorage.removeItem(key);
  } catch {
    // ignore
  }
}

export type DraftSetter<T> = (next: T | ((prev: T) => T)) => void;

/**
 * useState that is restored from, and saved to, sessionStorage.
 * Returns [value, setValue, clear]; call clear() on submit or cancel.
 * `isValid` can reject a stored value that no longer fits (it falls back to `initial`).
 */
export function useDraft<T>(
  formId: string,
  initial: T,
  isValid?: (v: unknown) => v is T,
): [T, DraftSetter<T>, () => void] {
  const { pathname } = useLocation();
  const key = draftKey(pathname, formId);
  const initialRef = useRef(initial);
  initialRef.current = initial;
  const [value, setValue] = useState<T>(() => readDraft(key, initial, isValid));

  const set = useCallback<DraftSetter<T>>(
    (next) => {
      setValue((prev) => {
        const v = typeof next === 'function' ? (next as (p: T) => T)(prev) : next;
        writeDraft(key, v);
        return v;
      });
    },
    [key],
  );

  const clear = useCallback(() => {
    removeDraft(key);
    setValue(initialRef.current);
  }, [key]);

  return [value, set, clear];
}
