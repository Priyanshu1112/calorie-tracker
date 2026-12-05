import { useState } from 'react';
import type { FormEvent } from 'react';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { Input } from '../../components/Input';
import { useToast } from '../../components/Toast';
import { useMeasurement, useSaveMeasurement } from '../../hooks/useWeights';
import { useDraft } from '../../hooks/useDraft';
import { useUrlDialog } from '../../hooks/useUrlDialog';
import { isValidDateString } from '../../lib/dates';
import type { Measurement } from '../../api/measurements';

const MIN_CM = 20;
const MAX_CM = 250;

type Field = 'waist_cm' | 'chest_cm' | 'arm_cm' | 'shoulder_cm';
const FIELDS: { key: Field; label: string }[] = [
  { key: 'waist_cm', label: 'Waist (cm)' },
  { key: 'chest_cm', label: 'Chest (cm)' },
  { key: 'arm_cm', label: 'Arm (cm)' },
  { key: 'shoulder_cm', label: 'Shoulder (cm)' },
];

function Inner({
  date,
  existing,
  online,
}: {
  date: string;
  existing: Measurement | null;
  online: boolean;
}) {
  const toast = useToast();
  const save = useSaveMeasurement();
  // Measurements are health data: a session draft per date, never in the URL; cleared on save.
  const [vals, setVals, clearVals] = useDraft<Record<Field, string>>(`measurements:${date}`, {
    waist_cm: existing?.waist_cm?.toString() ?? '',
    chest_cm: existing?.chest_cm?.toString() ?? '',
    arm_cm: existing?.arm_cm?.toString() ?? '',
    shoulder_cm: existing?.shoulder_cm?.toString() ?? '',
  });
  const [error, setError] = useState<string>();

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const parsed: Record<Field, number | null> = {
      waist_cm: null,
      chest_cm: null,
      arm_cm: null,
      shoulder_cm: null,
    };
    let any = false;
    for (const { key } of FIELDS) {
      const t = vals[key].trim();
      if (t === '') continue;
      const n = Number(t);
      if (!Number.isFinite(n) || n < MIN_CM || n > MAX_CM) {
        setError(`Each measurement must be between ${MIN_CM} and ${MAX_CM} cm.`);
        return;
      }
      parsed[key] = Math.round(n * 10) / 10;
      any = true;
    }
    if (!any) {
      setError('Enter at least one measurement.');
      return;
    }
    setError(undefined);
    save.mutate(
      { id: existing?.id ?? crypto.randomUUID(), date, ...parsed },
      {
        onSuccess: () => {
          clearVals();
          toast.show('Measurements saved.', 'success');
        },
        onError: () => toast.show("Couldn't save. Check internet and try again.", 'error'),
      },
    );
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-3" noValidate>
      <div className="grid grid-cols-2 gap-3">
        {FIELDS.map(({ key, label }) => (
          <Input
            key={key}
            label={label}
            type="number"
            inputMode="decimal"
            step="0.1"
            value={vals[key]}
            onChange={(e) => setVals((v) => ({ ...v, [key]: e.target.value }))}
          />
        ))}
      </div>
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
      <Button type="submit" variant="secondary" loading={save.isPending} disabled={!online}>
        Save measurements
      </Button>
      {!online && <p className="text-sm text-muted dark:text-muted-dark">Needs internet</p>}
    </form>
  );
}

export function MeasurementsForm({ today, online }: { today: string; online: boolean }) {
  // The picked date is kept in the URL (?mdate=), validated and never in the future.
  const url = useUrlDialog();
  const raw = url.params.get('mdate');
  const date = raw !== null && isValidDateString(raw) && raw < today ? raw : today;
  const setDate = (d: string) => url.set({ mdate: d === today ? null : d });
  const q = useMeasurement(date);
  return (
    <Card>
      <h2 className="mb-3 text-xl font-semibold">Measurements</h2>
      <div className="mb-3">
        <Input
          label="Date"
          type="date"
          value={date}
          max={today}
          onChange={(e) => e.target.value && setDate(e.target.value)}
        />
      </div>
      {q.isPending ? (
        <p className="text-sm text-muted dark:text-muted-dark">Loading…</p>
      ) : (
        <Inner
          key={`${date}-${q.data?.id ?? 'new'}-${q.dataUpdatedAt}`}
          date={date}
          existing={q.data ?? null}
          online={online}
        />
      )}
    </Card>
  );
}
