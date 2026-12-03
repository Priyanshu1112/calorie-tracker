import { useState } from 'react';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import {
  formatKg,
  lastTimeText,
  prefillKg,
  useDeleteSet,
  useSaveSet,
} from '../../hooks/useWorkout';
import type { TrainingSuggestion } from '../../api/trainingSuggestions';
import type { WorkoutSet } from '../../api/workouts';
import { deloadSets } from '../../lib/training';
import type { Exercise, TemplateSlot } from '../../lib/training';
import { SetRow } from './SetRow';
import type { SetRowState } from './SetRow';

const MAX_SETS = 20; // workout_sets.set_index check 1..20

export interface ExerciseCardProps {
  sessionId: string;
  slot: TemplateSlot;
  exercise: Exercise;
  deload: boolean;
  /** Live sets already saved for this exercise in this session. */
  savedSets: readonly WorkoutSet[];
  lastSets: readonly WorkoutSet[];
  lastDate: string | null;
  suggestions: readonly TrainingSuggestion[];
  onRest: (seconds: number) => void;
  onInfo: (exercise: Exercise) => void;
}

const isBodyweight = (ex: Exercise) => ex.kind === 'bodyweight' || ex.equipment === 'bodyweight';

function initialRows(p: ExerciseCardProps, kg: number | null): SetRowState[] {
  const rows: SetRowState[] = p.savedSets.map((s) => ({
    id: s.id,
    index: s.set_index,
    kg: formatKg(s.kg),
    reps: s.reps,
    warmup: s.warmup,
    saved: true,
  }));
  const target = p.deload ? deloadSets(p.slot.sets) : p.slot.sets;
  let index = rows.reduce((m, r) => Math.max(m, r.index), 0);
  while (rows.length < target && index < MAX_SETS) {
    index += 1;
    rows.push({
      id: crypto.randomUUID(),
      index,
      kg: kg === null ? '' : formatKg(kg),
      reps: p.slot.repMin,
      warmup: false,
      saved: false,
    });
  }
  return rows;
}

export function ExerciseCard(props: ExerciseCardProps) {
  const { sessionId, slot, exercise, deload, lastSets, lastDate, suggestions, onRest, onInfo } =
    props;
  const bodyweight = isBodyweight(exercise);
  const startKg = prefillKg(exercise, suggestions, lastSets);
  const [rows, setRows] = useState<SetRowState[]>(() => initialRows(props, startKg));
  const save = useSaveSet(sessionId);
  const remove = useDeleteSet(sessionId);
  const targetSets = deload ? deloadSets(slot.sets) : slot.sets;
  const timed = exercise.id === 'plank' || exercise.id === 'side_plank';

  const patch = (id: string, p: Partial<SetRowState>) =>
    setRows((rs) => rs.map((r) => (r.id === id ? { ...r, ...p } : r)));

  function done(row: SetRowState) {
    patch(row.id, { saved: true }); // optimistic
    save.mutate(
      {
        id: row.id,
        session_id: sessionId,
        exercise_id: exercise.id,
        set_index: row.index,
        kg: bodyweight ? 0 : Number(row.kg),
        reps: row.reps,
        warmup: row.warmup,
      },
      {
        onSuccess: () => onRest(slot.restSec),
        onError: () => patch(row.id, { saved: false }),
      },
    );
  }

  function removeRow(row: SetRowState) {
    if (!row.saved) {
      setRows((rs) => rs.filter((r) => r.id !== row.id));
      return;
    }
    remove.mutate(row.id, { onSuccess: () => setRows((rs) => rs.filter((r) => r.id !== row.id)) });
  }

  function addSet() {
    setRows((rs) => {
      const last = rs[rs.length - 1];
      const index = rs.reduce((m, r) => Math.max(m, r.index), 0) + 1;
      return [
        ...rs,
        {
          id: crypto.randomUUID(),
          index,
          kg: last ? last.kg : startKg === null ? '' : formatKg(startKg),
          reps: last ? last.reps : slot.repMin,
          warmup: false,
          saved: false,
        },
      ];
    });
  }

  return (
    <Card className="flex flex-col gap-2" aria-label={exercise.name} role="group">
      <button
        type="button"
        onClick={() => onInfo(exercise)}
        className="min-h-[44px] text-left text-xl font-semibold underline decoration-muted/50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
      >
        {exercise.name}
      </button>
      <p className="text-sm text-muted dark:text-muted-dark">{lastTimeText(lastSets, lastDate)}</p>
      <p className="text-sm">
        Target: {targetSets} × {slot.repMin}–{slot.repMax}
        {timed ? ' seconds' : ''}
        {exercise.equipment === 'dumbbell' ? ' (kg per hand)' : ''}
        {deload && <span className="ml-2 font-semibold text-warn">Deload week</span>}
      </p>
      <ul className="flex flex-col gap-2">
        {rows.map((r, i) => (
          <SetRow
            key={r.id}
            row={r}
            position={i + 1}
            bodyweight={bodyweight}
            perHand={exercise.equipment === 'dumbbell'}
            repsLabel={timed ? 'Seconds' : 'Reps'}
            onChange={(p) => patch(r.id, { ...p, saved: false })}
            onDone={() => done(r)}
            onRemove={() => removeRow(r)}
          />
        ))}
      </ul>
      {rows.length < MAX_SETS && (
        <Button variant="secondary" onClick={addSet}>
          + Add set
        </Button>
      )}
    </Card>
  );
}
