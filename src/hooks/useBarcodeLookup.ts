import { useCallback, useState } from 'react';
import { lookupBarcode } from '../api/offProducts';
import type { LookupResult } from '../api/offProducts';
import { normalizeBarcode } from '../lib/barcode';

export type LookupState =
  | { phase: 'idle' }
  | { phase: 'loading' }
  | { phase: 'invalid' }
  | { phase: 'done'; barcode: string; result: LookupResult };

/** Looks up a typed or scanned barcode (cache, then Open Food Facts). */
export function useBarcodeLookup() {
  const [state, setState] = useState<LookupState>({ phase: 'idle' });

  const lookup = useCallback(async (raw: string) => {
    const gtin = normalizeBarcode(raw);
    if (gtin === null) {
      setState({ phase: 'invalid' });
      return;
    }
    setState({ phase: 'loading' });
    try {
      const result = await lookupBarcode(gtin);
      setState({ phase: 'done', barcode: gtin, result });
    } catch {
      setState({ phase: 'done', barcode: gtin, result: { status: 'busy' } });
    }
  }, []);

  const reset = useCallback(() => setState({ phase: 'idle' }), []);
  return { state, lookup, reset };
}
