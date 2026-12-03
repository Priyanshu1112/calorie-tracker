import { useState } from 'react';
import type { FoodLog } from '../../api/foodLogs';
import { Button } from '../../components/Button';
import { BottomSheet } from '../../components/BottomSheet';
import { Card } from '../../components/Card';
import { Input } from '../../components/Input';
import { MEAL_LABEL } from '../../lib/foodSearch';
import type { Meal } from '../../lib/foodSearch';

function Row({
  log,
  hideKcal,
  onEdit,
  onDelete,
}: {
  log: FoodLog;
  hideKcal: boolean;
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
            {log.off_barcode && ' · Open Food Facts · not verified'}
          </p>
        </div>
        <div className="flex items-center gap-1">
          {!hideKcal && (
            <span className="whitespace-nowrap tabular-nums">{Math.round(log.kcal)} kcal</span>
          )}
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

type Panel = 'quick' | 'template' | null;

export function MealSection({
  meal,
  logs,
  hideKcal,
  onAdd,
  onEdit,
  onDelete,
  onQuickAdd,
  onSaveTemplate,
}: {
  meal: Meal;
  logs: FoodLog[];
  /** Safety-flagged users never see calorie numbers (and cannot type one in). */
  hideKcal: boolean;
  onAdd: (meal: Meal) => void;
  onEdit: (log: FoodLog) => void;
  onDelete: (log: FoodLog) => void;
  onQuickAdd: (meal: Meal, kcal: number) => void;
  onSaveTemplate: (meal: Meal, name: string, logs: FoodLog[]) => void;
}) {
  const [menu, setMenu] = useState(false);
  const [panel, setPanel] = useState<Panel>(null);
  const [kcalText, setKcalText] = useState('');
  const [nameText, setNameText] = useState('');
  const kcal = logs.reduce((s, l) => s + l.kcal, 0);
  const label = MEAL_LABEL[meal];
  const canTemplate = logs.some((l) => l.food_id !== null || l.user_food_id !== null);

  const kcalNum = Number(kcalText);
  const kcalOk =
    kcalText.trim() !== '' && Number.isInteger(kcalNum) && kcalNum >= 1 && kcalNum <= 5000;
  const nameOk = nameText.trim().length > 0;
  const close = () => {
    setPanel(null);
    setKcalText('');
    setNameText('');
  };

  return (
    <Card aria-label={label} role="region">
      <div className="mb-1 flex items-center justify-between">
        <h2 className="text-xl">{label}</h2>
        <div className="flex items-center gap-1">
          {!hideKcal && (
            <span className="text-sm tabular-nums text-muted dark:text-muted-dark">
              {Math.round(kcal)} kcal
            </span>
          )}
          {(!hideKcal || canTemplate) && (
            <button
              type="button"
              aria-label={`${label} options`}
              aria-expanded={menu}
              onClick={() => setMenu((o) => !o)}
              className="inline-flex h-11 w-11 items-center justify-center rounded-card focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
            >
              ⋯
            </button>
          )}
        </div>
      </div>
      {menu && (
        <div className="mb-2 flex gap-2">
          {!hideKcal && (
            <Button
              variant="secondary"
              className="flex-1"
              onClick={() => {
                setMenu(false);
                setPanel('quick');
              }}
            >
              Quick add calories
            </Button>
          )}
          {canTemplate && (
            <Button
              variant="secondary"
              className="flex-1"
              onClick={() => {
                setMenu(false);
                setPanel('template');
              }}
            >
              Save as template
            </Button>
          )}
        </div>
      )}
      {logs.length > 0 && (
        <ul aria-label={`${label} foods`}>
          {logs.map((l) => (
            <Row key={l.id} log={l} hideKcal={hideKcal} onEdit={onEdit} onDelete={onDelete} />
          ))}
        </ul>
      )}
      <Button variant="secondary" className="mt-2 w-full" needsInternet onClick={() => onAdd(meal)}>
        + Add<span className="sr-only"> to {label}</span>
      </Button>

      <BottomSheet open={panel === 'quick'} onClose={close} title={`Quick add to ${label}`}>
        <form
          className="flex flex-col gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (!kcalOk) return;
            onQuickAdd(meal, kcalNum);
            close();
          }}
        >
          <Input
            label="Calories"
            inputMode="numeric"
            value={kcalText}
            onChange={(e) => setKcalText(e.target.value)}
            error={
              kcalText.trim() !== '' && !kcalOk ? 'Enter a whole number from 1 to 5000.' : undefined
            }
          />
          <Button type="submit" disabled={!kcalOk}>
            Add
          </Button>
        </form>
      </BottomSheet>

      <BottomSheet open={panel === 'template'} onClose={close} title="Save as template">
        <form
          className="flex flex-col gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (!nameOk) return;
            onSaveTemplate(meal, nameText.trim(), logs);
            close();
          }}
        >
          <Input
            label="Template name"
            maxLength={60}
            value={nameText}
            onChange={(e) => setNameText(e.target.value)}
          />
          <Button type="submit" disabled={!nameOk}>
            Save
          </Button>
        </form>
      </BottomSheet>
    </Card>
  );
}
