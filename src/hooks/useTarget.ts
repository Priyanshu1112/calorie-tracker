import { useQuery } from '@tanstack/react-query';
import { currentTarget } from '../api/targets';
import type { Target } from '../api/targets';

/** The target in force on `date` (null when none yet). */
export function useTarget(date: string | null) {
  return useQuery({
    queryKey: ['target', date],
    enabled: date !== null,
    queryFn: async (): Promise<Target | null> => {
      const { data, error } = await currentTarget(date as string);
      if (error) throw error;
      return data;
    },
  });
}
