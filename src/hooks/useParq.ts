import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { getParq, saveParq } from '../api/parq';
import type { ParqResponse } from '../api/parq';
import { useToast } from '../components/Toast';
import { PARQ_VERSION, parqState } from '../lib/parq';
import type { ParqState } from '../lib/parq';

const key = (userId: string | undefined) => ['parq', userId];

export function useParq(userId: string | undefined, safetyFlags: readonly string[]) {
  const qc = useQueryClient();
  const toast = useToast();
  const query = useQuery({
    queryKey: key(userId),
    enabled: Boolean(userId),
    queryFn: async (): Promise<ParqResponse | null> => {
      const res = await getParq(userId as string);
      if (res.error) throw res.error;
      return res.data as ParqResponse | null;
    },
  });
  const row = query.data ?? null;
  const state: ParqState = parqState(row, safetyFlags);

  // The unique index allows one active row per user, so a re-save reuses the row id.
  const save = useMutation({
    mutationFn: async (input: { answers: boolean[]; doctorCleared: boolean }) => {
      const res = await saveParq({
        id: row?.id ?? crypto.randomUUID(),
        answers: input.answers,
        doctor_cleared: input.doctorCleared,
        version: PARQ_VERSION,
      });
      if (res.error) throw res.error;
      return res.data as ParqResponse;
    },
    onSuccess: (data) => qc.setQueryData(key(userId), data),
    onError: () => toast.show("Couldn't save. Check internet and try again.", 'error'),
  });

  return { ...query, row, state, save };
}
