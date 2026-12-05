import { useCallback, useMemo } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { withParam } from '../lib/urlParams';

type DialogState = { dialog?: boolean } | null;
export type ParamUpdates = Record<string, string | null>;

/**
 * Keeps which sheet/dialog is open in URL search params (ui-ux "State survives reload").
 * open() pushes a history entry so Back closes the dialog; set() replaces the entry (tab,
 * search text inside an open dialog); close() removes the dialog's params, going back when
 * we pushed the entry so the history stays clean. Values are validated by the caller with
 * src/lib/urlParams.ts; null or empty values are removed.
 */
export function useUrlDialog() {
  const [params, setParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const state = location.state as DialogState;
  const pushed = state?.dialog === true;

  const apply = useCallback(
    (updates: ParamUpdates) => {
      let next = new URLSearchParams(params);
      for (const [k, v] of Object.entries(updates)) next = withParam(next, k, v);
      return next;
    },
    [params],
  );

  return useMemo(
    () => ({
      params,
      open: (updates: ParamUpdates) => setParams(apply(updates), { state: { dialog: true } }),
      set: (updates: ParamUpdates) => setParams(apply(updates), { replace: true, state }),
      close: (keys: string[]) => {
        if (pushed) {
          navigate(-1);
          return;
        }
        const next = new URLSearchParams(params);
        for (const k of keys) next.delete(k);
        setParams(next, { replace: true });
      },
    }),
    [params, setParams, apply, state, pushed, navigate],
  );
}
