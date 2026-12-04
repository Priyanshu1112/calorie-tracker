import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { QueryClient, QueryClientProvider, dehydrate, hydrate } from '@tanstack/react-query';
import type { DehydratedState } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';

vi.mock('../../api/exercises', () => ({
  listExercises: () =>
    Promise.resolve({
      data: [
        {
          id: 'barbell_bench_press',
          name: 'Barbell bench press',
          primary_muscles: ['chest'],
          secondary_muscles: [],
          equipment: 'barbell',
          kind: 'compound',
          harder_id: null,
          easier_id: null,
          description: '',
          cues: [],
          source: 'test',
        },
      ],
      error: null,
    }),
}));

import { useExercises } from '../useExercises';

const wrap = (client: QueryClient) =>
  function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  };

describe('useExercises', () => {
  it('still returns a Map after the query cache went through JSON (IndexedDB persist)', async () => {
    const first = new QueryClient();
    const a = renderHook(() => useExercises(), { wrapper: wrap(first) });
    await waitFor(() => expect(a.result.current.data).toBeInstanceOf(Map));

    // What the persister does: serialize the cache, then restore it after a page reload.
    const restoredJson = JSON.parse(JSON.stringify(dehydrate(first))) as DehydratedState;
    const second = new QueryClient();
    hydrate(second, restoredJson);
    const b = renderHook(() => useExercises(), { wrapper: wrap(second) });
    expect(b.result.current.data).toBeInstanceOf(Map);
    expect(b.result.current.data?.get('barbell_bench_press')?.name).toBe('Barbell bench press');
  });
});
