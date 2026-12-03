import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { getDayStatus, setDayComplete } from '../api/foodLogs';
import type { DayStatus } from '../api/foodLogs';

const key = (date: string) => ['dayStatus', date] as const;

/** Whether the user marked `date` as complete (a missing row means not complete). */
export function useDayComplete(date: string) {
  return useQuery({
    queryKey: key(date),
    queryFn: async (): Promise<boolean> => {
      const res = await getDayStatus(date);
      if (res.error) throw res.error;
      return (res.data as DayStatus | null)?.complete ?? false;
    },
  });
}

export function useSetDayComplete(date: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (complete: boolean) => {
      const { error } = await setDayComplete(date, complete);
      if (error) throw error;
    },
    onMutate: async (complete) => {
      await qc.cancelQueries({ queryKey: key(date) });
      const previous = qc.getQueryData<boolean>(key(date));
      qc.setQueryData<boolean>(key(date), complete);
      return { previous };
    },
    onError: (_e, _v, ctx) => qc.setQueryData(key(date), ctx?.previous ?? false),
    onSettled: () => qc.invalidateQueries({ queryKey: key(date) }),
  });
}
