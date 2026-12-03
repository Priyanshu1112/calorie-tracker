import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { addFoodLogs, listFoodLogs } from '../../api/foodLogs';
import type { FoodLog } from '../../api/foodLogs';
import { BottomSheet } from '../../components/BottomSheet';
import { Button } from '../../components/Button';
import { useToast } from '../../components/Toast';
import { addDays } from '../../lib/dates';
import { copyLogs } from '../../lib/fastLog';

/**
 * Copies all of the previous day's logs to `date` (new ids). Asks first when `date` already has
 * logs, so nothing is doubled by accident.
 */
export function CopyYesterdayButton({
  date,
  existingCount,
}: {
  date: string;
  existingCount: number;
}) {
  const toast = useToast();
  const qc = useQueryClient();
  const [confirm, setConfirm] = useState(false);

  const copy = useMutation({
    mutationFn: async (): Promise<number> => {
      const { data, error } = await listFoodLogs(addDays(date, -1));
      if (error) throw error;
      const rows = copyLogs(data as FoodLog[], date, () => crypto.randomUUID());
      if (rows.length === 0) return 0;
      const r = await addFoodLogs(rows);
      if (r.error) throw r.error;
      return rows.length;
    },
    onSuccess: (n) => {
      if (n === 0) toast.show('Nothing logged on the day before.', 'info');
    },
    onError: () => toast.show("Couldn't copy. Check internet and try again.", 'error'),
    onSettled: () => qc.invalidateQueries({ queryKey: ['foodLogs', date] }),
  });

  return (
    <>
      <Button
        variant="secondary"
        className="w-full"
        loading={copy.isPending}
        onClick={() => (existingCount > 0 ? setConfirm(true) : copy.mutate())}
      >
        Copy yesterday
      </Button>
      <BottomSheet open={confirm} onClose={() => setConfirm(false)} title="Copy yesterday?">
        <div className="flex flex-col gap-3">
          <p>This day already has food logged. Copying adds yesterday's food on top of it.</p>
          <div className="flex gap-2">
            <Button variant="secondary" className="flex-1" onClick={() => setConfirm(false)}>
              Cancel
            </Button>
            <Button
              className="flex-1"
              onClick={() => {
                setConfirm(false);
                copy.mutate();
              }}
            >
              Copy anyway
            </Button>
          </div>
        </div>
      </BottomSheet>
    </>
  );
}
