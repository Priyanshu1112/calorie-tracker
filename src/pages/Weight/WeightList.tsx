import { useState } from 'react';
import { Button } from '../../components/Button';
import { Input } from '../../components/Input';
import { useToast } from '../../components/Toast';
import { useDraft } from '../../hooks/useDraft';
import { useUrlDialog } from '../../hooks/useUrlDialog';
import { parseKg, useDeleteWeight, useSaveWeight } from '../../hooks/useWeights';
import type { Weight } from '../../api/weights';

function Row({ w, online }: { w: Weight; online: boolean }) {
  const toast = useToast();
  const save = useSaveWeight();
  const del = useDeleteWeight();
  // The row being edited is in the URL (?editw=<date>); the typed kg is a session draft.
  const url = useUrlDialog();
  const editing = url.params.get('editw') === w.date;
  const [text, setText, clearText] = useDraft(`weight-edit:${w.date}`, '');
  const setEditing = (on: boolean) => {
    if (!on) clearText();
    url.set({ editw: on ? w.date : null });
  };
  const [error, setError] = useState<string>();

  const startEdit = () => {
    setText(w.kg.toFixed(1));
    setError(undefined);
    setEditing(true);
  };

  const submit = () => {
    const kg = parseKg(text);
    if (kg === null) {
      setError('Enter a weight between 25 and 300 kg.');
      return;
    }
    save.mutate(
      { date: w.date, kg },
      {
        onSuccess: () => setEditing(false),
        onError: () => toast.show("Couldn't save. Check internet and try again.", 'error'),
      },
    );
  };

  const remove = () =>
    del.mutate(w.id, {
      onError: () => toast.show("Couldn't delete. Check internet and try again.", 'error'),
    });

  if (editing) {
    return (
      <li className="flex flex-col gap-2 py-3">
        <p className="text-sm text-muted dark:text-muted-dark">{w.date}</p>
        <Input
          label={`Weight for ${w.date} (kg)`}
          type="number"
          inputMode="decimal"
          step="0.1"
          value={text}
          error={error}
          onChange={(e) => setText(e.target.value)}
        />
        <div className="flex gap-2">
          <Button onClick={submit} loading={save.isPending} disabled={!online}>
            Save
          </Button>
          <Button variant="ghost" onClick={() => setEditing(false)}>
            Cancel
          </Button>
        </div>
        {!online && <p className="text-sm text-muted dark:text-muted-dark">Needs internet</p>}
      </li>
    );
  }

  return (
    <li className="flex items-center justify-between gap-2 py-2">
      <div>
        <p className="text-xl font-semibold">{w.kg.toFixed(1)} kg</p>
        <p className="text-sm text-muted dark:text-muted-dark">{w.date}</p>
      </div>
      <div className="flex gap-1">
        <Button variant="ghost" onClick={startEdit} aria-label={`Edit weight for ${w.date}`}>
          Edit
        </Button>
        <Button
          variant="ghost"
          onClick={remove}
          loading={del.isPending}
          disabled={!online}
          aria-label={`Delete weight for ${w.date}`}
        >
          Delete
        </Button>
      </div>
    </li>
  );
}

export function WeightList({ weights, online }: { weights: Weight[]; online: boolean }) {
  const sorted = [...weights].sort((a, b) => (a.date < b.date ? 1 : -1));
  return (
    <ul className="divide-y divide-muted/20" aria-label="Weigh-ins">
      {sorted.map((w) => (
        <Row key={w.id} w={w} online={online} />
      ))}
    </ul>
  );
}
