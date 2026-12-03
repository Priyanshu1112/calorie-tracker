import { useState } from 'react';
import type { FoodLog } from '../../api/foodLogs';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { MEAL_LABEL } from '../../lib/foodSearch';
import type { Meal } from '../../lib/foodSearch';

function Row({
  log,
  onEdit,
  onDelete,
}: {
  log: FoodLog;
  onEdit: (log: FoodLog) => void;
  onDelete: (log: FoodLog) => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <li className="border-t border-muted/20 py-2 first:border-t-0">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate">{log.name_snapshot}</p>
          <p className="text-sm text-muted dark:text-muted-dark">
            {log.qty} {log.unit}
          </p>
        </div>
        <div className="flex items-center gap-1">
          <span className="whitespace-nowrap tabular-nums">{Math.round(log.kcal)} kcal</span>
          <button
            type="button"
            aria-label={`Options for ${log.name_snapshot}`}
            aria-expanded={open}
            onClick={() => setOpen((o) => !o)}
            className="inline-flex h-11 w-11 items-center justify-center rounded-card focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
          >
            ⋯
          </button>
        </div>
      </div>
      {open && (
        <div className="mt-1 flex gap-2">
          <Button
            variant="secondary"
            className="flex-1"
            onClick={() => {
              setOpen(false);
              onEdit(log);
            }}
          >
            Edit qty
          </Button>
          <Button
            variant="secondary"
            className="flex-1"
            onClick={() => {
              setOpen(false);
              onDelete(log);
            }}
          >
            Delete
          </Button>
        </div>
      )}
    </li>
  );
}

export function MealSection({
  meal,
  logs,
  onAdd,
  onEdit,
  onDelete,
}: {
  meal: Meal;
  logs: FoodLog[];
  onAdd: (meal: Meal) => void;
  onEdit: (log: FoodLog) => void;
  onDelete: (log: FoodLog) => void;
}) {
  const kcal = logs.reduce((s, l) => s + l.kcal, 0);
  const label = MEAL_LABEL[meal];
  return (
    <Card aria-label={label} role="region">
      <div className="mb-1 flex items-center justify-between">
        <h2 className="text-xl">{label}</h2>
        <span className="text-sm tabular-nums text-muted dark:text-muted-dark">
          {Math.round(kcal)} kcal
        </span>
      </div>
      {logs.length > 0 && (
        <ul aria-label={`${label} foods`}>
          {logs.map((l) => (
            <Row key={l.id} log={l} onEdit={onEdit} onDelete={onDelete} />
          ))}
        </ul>
      )}
      <Button variant="secondary" className="mt-2 w-full" needsInternet onClick={() => onAdd(meal)}>
        + Add<span className="sr-only"> to {label}</span>
      </Button>
    </Card>
  );
}
