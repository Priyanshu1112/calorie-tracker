import { useMemo, useState } from 'react';
import type { FoodLog } from '../../api/foodLogs';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { Disclaimer } from '../../components/Disclaimer';
import { BottomSheet } from '../../components/BottomSheet';
import { MacroBar } from '../../components/MacroBar';
import { NumberStepper } from '../../components/NumberStepper';
import { ProgressRing } from '../../components/ProgressRing';
import { useToast } from '../../components/Toast';
import { useFoodLogMutations, useFoodLogs } from '../../hooks/useFoodLogs';
import { useProfile } from '../../hooks/useProfile';
import { useSession } from '../../hooks/useSession';
import { useTarget } from '../../hooks/useTarget';
import { addDays, localToday } from '../../lib/dates';
import { dayTotals, MEALS, scaleLog } from '../../lib/foodSearch';
import type { FoodCandidate, Meal } from '../../lib/foodSearch';
import { stepperFor } from './FoodQtyForm';
import type { QtyChoice } from './FoodQtyForm';
import { AddFoodSheet } from './AddFoodSheet';
import { MealSection } from './MealSection';

const SAVE_ERROR = "Couldn't save. Check internet and try again.";

export default function Today() {
  const { session } = useSession();
  const userId = session?.user.id ?? '';
  const { data: profile } = useProfile(session?.user.id);
  if (!profile) return null;
  return <TodayBody userId={userId} timezone={profile.timezone} dietType={profile.diet_type} />;
}

function TodayBody({
  userId,
  timezone,
  dietType,
}: {
  userId: string;
  timezone: string;
  dietType: string;
}) {
  const toast = useToast();
  const today = useMemo(() => localToday(timezone), [timezone]);
  const [date, setDate] = useState(today);
  const [addMeal, setAddMeal] = useState<Meal | null>(null);
  const [editing, setEditing] = useState<FoodLog | null>(null);
  const [editQty, setEditQty] = useState(1);

  const logs = useFoodLogs(date);
  const target = useTarget(date);
  const { add, update, remove } = useFoodLogMutations(date, userId);

  const rows = useMemo(() => logs.data ?? [], [logs.data]);
  const totals = useMemo(() => dayTotals(rows), [rows]);
  const t = target.data;
  const showTarget = t !== null && t !== undefined && !t.hidden && t.kcal !== null;

  const onAdd = (meal: Meal, food: FoodCandidate, c: QtyChoice) => {
    add.mutate(
      {
        id: crypto.randomUUID(),
        date,
        meal,
        food_id: food.kind === 'food' ? food.id : null,
        user_food_id: food.kind === 'user' ? food.id : null,
        name_snapshot: food.name,
        qty: c.qty,
        unit: c.unit,
        grams: c.grams,
        kcal: c.kcal,
        protein_g: c.protein_g,
        fat_g: c.fat_g,
        carbs_g: c.carbs_g,
        // Only verified shared foods count as verified (no tick on estimates or own foods).
        unverified: !(food.kind === 'food' && food.verified),
      },
      { onError: () => toast.show(SAVE_ERROR, 'error') },
    );
  };

  const startEdit = (log: FoodLog) => {
    setEditQty(log.qty);
    setEditing(log);
  };

  const saveEdit = () => {
    if (!editing) return;
    const { qty, grams, kcal, protein_g, fat_g, carbs_g } = scaleLog(editing, editQty);
    update.mutate(
      { id: editing.id, patch: { qty, grams, kcal, protein_g, fat_g, carbs_g } },
      { onError: () => toast.show(SAVE_ERROR, 'error') },
    );
    setEditing(null);
  };

  const lim = editing ? stepperFor(editing.unit) : stepperFor('g');

  return (
    <main className="mx-auto flex max-w-xl flex-col gap-4 px-4 pt-4">
      <header className="flex items-center justify-between">
        <button
          type="button"
          aria-label="Previous day"
          onClick={() => setDate((d) => addDays(d, -1))}
          className="inline-flex h-11 w-11 items-center justify-center rounded-card bg-surface focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary dark:bg-surface-dark"
        >
          ◀&#xFE0E;
        </button>
        <h1 className="text-xl" data-testid="today-date">
          {date === today ? `Today, ${date}` : date}
        </h1>
        <button
          type="button"
          aria-label="Next day"
          disabled={date >= today}
          onClick={() => setDate((d) => addDays(d, 1))}
          className="inline-flex h-11 w-11 items-center justify-center rounded-card bg-surface focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary disabled:opacity-40 dark:bg-surface-dark"
        >
          ▶&#xFE0E;
        </button>
      </header>

      <Card className="flex flex-col items-center gap-4">
        {showTarget && t.kcal !== null ? (
          <ProgressRing value={totals.kcal} max={t.kcal} label="kcal left" />
        ) : (
          <p className="text-[40px] tabular-nums" aria-label="kcal eaten">
            {Math.round(totals.kcal)} <span className="text-sm">kcal eaten</span>
          </p>
        )}
        {showTarget && t.protein_g !== null && t.fat_g !== null && t.carbs_g !== null && (
          <div className="flex w-full flex-col gap-2">
            <MacroBar label="Protein" value={totals.protein_g} max={t.protein_g} />
            <MacroBar label="Fat" value={totals.fat_g} max={t.fat_g} />
            <MacroBar label="Carbs" value={totals.carbs_g} max={t.carbs_g} />
          </div>
        )}
      </Card>

      {logs.isError && (
        <p className="text-danger">Couldn't load your food. Check internet and refresh.</p>
      )}

      {MEALS.map((m) => (
        <MealSection
          key={m}
          meal={m}
          logs={rows.filter((l) => l.meal === m)}
          onAdd={setAddMeal}
          onEdit={startEdit}
          onDelete={(l) =>
            remove.mutate(l.id, {
              onError: () => toast.show("Couldn't delete. Check internet and try again.", 'error'),
            })
          }
        />
      ))}

      <AddFoodSheet
        meal={addMeal}
        dietType={dietType}
        onClose={() => setAddMeal(null)}
        onAdd={onAdd}
      />

      <BottomSheet
        open={editing !== null}
        onClose={() => setEditing(null)}
        title={editing ? `Edit ${editing.name_snapshot}` : 'Edit'}
      >
        {editing && (
          <div className="flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <span className="text-sm">Quantity ({editing.unit})</span>
              <NumberStepper
                label="Quantity"
                value={editQty}
                onChange={setEditQty}
                min={lim.min}
                max={lim.max}
                step={lim.step}
              />
            </div>
            <Button needsInternet onClick={saveEdit}>
              Save
            </Button>
          </div>
        )}
      </BottomSheet>

      <footer className="pb-4 text-center">
        <Disclaimer />
      </footer>
    </main>
  );
}
