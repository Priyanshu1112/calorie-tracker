import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { latestAdjustment, respond } from '../api/adjustments';
import type { Adjustment } from '../api/adjustments';
import { runWeeklyAdjust } from '../api/functions';

/** This week's adjustment. Opening the screen runs the weekly-adjust function (idempotent per week). */
export function useCheckIn(weekStart: string | null) {
  return useQuery({
    queryKey: ['checkin', weekStart],
    enabled: weekStart !== null,
    queryFn: async (): Promise<Adjustment> => {
      const res = await runWeeklyAdjust();
      const adjustment: Adjustment | null = res.data;
      if (res.error || !adjustment) throw new Error('NO_ADJUSTMENT');
      return adjustment;
    },
  });
}

/** True while the newest adjustment is waiting for Accept / Dismiss (drives the nav badge). */
export function usePendingAdjustment(userId: string | undefined) {
  return useQuery({
    queryKey: ['adjustment', 'latest', userId],
    enabled: userId !== undefined,
    queryFn: async (): Promise<boolean> => {
      const { data, error } = await latestAdjustment();
      if (error) throw error;
      return data?.status === 'pending';
    },
  });
}

/** Accept (creates the new target) or dismiss (keeps the target) via the respond_adjustment RPC. */
export function useRespondAdjustment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (v: { id: string; accept: boolean }) => {
      const { error } = await respond(v.id, v.accept);
      if (error) throw error;
    },
    onSuccess: async () => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: ['checkin'] }),
        qc.invalidateQueries({ queryKey: ['adjustment'] }),
        qc.invalidateQueries({ queryKey: ['target'] }),
      ]);
    },
  });
}
