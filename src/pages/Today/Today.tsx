import { useMemo, useState } from 'react';
import type { FoodLog } from '../../api/foodLogs';
import type { OffProduct } from '../../api/offProducts';
import { SfxWord } from '../../anime/SfxWord';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { Disclaimer } from '../../components/Disclaimer';
import { BottomSheet } from '../../components/BottomSheet';
import { MacroBar } from '../../components/MacroBar';
import { NumberStepper } from '../../components/NumberStepper';
import { ProgressRing } from '../../components/ProgressRing';
import { useToast } from '../../components/Toast';
import { useFoodLogMutations, useFoodLogs } from '../../hooks/useFoodLogs';
import { useApplyTemplate, useTemplateMutations } from '../../hooks/useTemplates';
import { useProfile } from '../../hooks/useProfile';
import { useSession } from '../../hooks/useSession';
import { useTarget } from '../../hooks/useTarget';
import { useDraft } from '../../hooks/useDraft';
import { useUrlDialog } from '../../hooks/useUrlDialog';
import { addDays, isValidDateString, localToday } from '../../lib/dates';
import { dayTotals, MEALS, scaleLog } from '../../lib/foodSearch';
import { parseOptionalEnumParam } from '../../lib/urlParams';
import type { FoodCandidate, Meal } from '../../lib/foodSearch';
import { stepperFor } from './FoodQtyForm';
import type { QtyChoice } from './FoodQtyForm';
import { AddFoodSheet } from './AddFoodSheet';
import { CopyYesterdayButton } from './CopyYesterdayButton';
import { DayCompleteToggle } from './DayCompleteToggle';
import { MealSection } from './MealSection';

const SAVE_ERROR = "Couldn't save. Check internet and try again.";

export default function Today() {
  const { session } = useSession();
  const userId = session?.user.id ?? '';
  const { data: profile } = useProfile(session?.user.id);
  if (!profile) return null;
  return (
    <TodayBody
      userId={userId}
      timezone={profile.timezone}
      dietType={profile.diet_type}
      flagged={profile.safety_flags.length > 0}
    />
  );
}

function TodayBody({
  userId,
  timezone,
  dietType,
  flagged,
}: {
  userId: string;
  timezone: string;
  dietType: string;
  /** Profile has safety flags: no calorie numbers anywhere (fitness-science safety rule). */
  flagged: boolean;
}) {
  const toast = useToast();
  const today = useMemo(() => localToday(timezone), [timezone]);
  // UI state lives in the URL (ui-ux "State survives reload"): ?date=, ?add=<meal>, ?edit=<log id>.
  const dialog = useUrlDialog();
  const rawDate = dialog.params.get('date');
  const date = rawDate !== null && isValidDateString(rawDate) && rawDate < today ? rawDate : today;
  const setDate = (f: (d: string) => string) => {
    const next = f(date);
    dialog.set({ date: next === today ? null : next });
  };
  const addMeal = parseOptionalEnumParam(dialog.params.get('add'), MEALS);
  const editId = dialog.params.get('edit');
  // The edited quantity is a food amount (health data): draft in sessionStorage, never the URL.
  const [editDraft, setEditDraft, clearEditDraft] = useDraft('edit-qty', { id: '', qty: 1 });
  // Counter: each logged food mounts a fresh "LOGGED!" word (it draws only in Anime mode).
  const [loggedCount, setLoggedCount] = useState(0);

  const logs = useFoodLogs(date);
  const target = useTarget(date);
  const { add, update, remove } = useFoodLogMutations(date, userId);
  const applyTemplate = useApplyTemplate(date);
  const templates = useTemplateMutations();

  const rows = useMemo(() => logs.data ?? [], [logs.data]);
  const editing = editId === null ? null : (rows.find((l) => l.id === editId) ?? null);
  const editQty = editing && editDraft.id === editing.id ? editDraft.qty : (editing?.qty ?? 1);
  const setEditQty = (qty: number) => {
    if (editing) setEditDraft({ id: editing.id, qty });
  };
  const closeEdit = () => {
    clearEditDraft();
    dialog.close(['edit']);
  };
  const totals = useMemo(() => dayTotals(rows), [rows]);
  const t = target.data;
  // A hidden target (or any safety flag) means no calorie number is shown or asked for. While the
  // target is still unknown (loading or failed) we hide too, so a hidden target never flashes a number.
  const hideKcal = flagged || t === undefined || t?.hidden === true;
  const showTarget = !hideKcal && t !== null && t !== undefined && t.kcal !== null;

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
      {
        onSuccess: () => setLoggedCount((n) => n + 1),
        onError: () => toast.show(SAVE_ERROR, 'error'),
      },
    );
  };

  const onAddOff = (meal: Meal, product: OffProduct, c: QtyChoice) => {
    add.mutate(
      {
        id: crypto.randomUUID(),
        date,
        meal,
        food_id: null,
        user_food_id: null,
        off_barcode: product.barcode,
        name_snapshot: product.name,
        qty: c.qty,
        unit: c.unit,
        grams: c.grams,
        kcal: c.kcal,
        protein_g: c.protein_g,
        fat_g: c.fat_g,
        carbs_g: c.carbs_g,
        // Open Food Facts data is never verified.
        unverified: true,
      },
      {
        onSuccess: () => setLoggedCount((n) => n + 1),
        onError: () => toast.show(SAVE_ERROR, 'error'),
      },
    );
  };

  const onQuickAdd = (meal: Meal, kcal: number) => {
    add.mutate(
      {
        id: crypto.randomUUID(),
        date,
        meal,
        food_id: null,
        user_food_id: null,
        quick_kcal: kcal,
        name_snapshot: 'Quick add',
        qty: 1,
        unit: 'serving',
        grams: 0,
        kcal,
        protein_g: 0,
        fat_g: 0,
        carbs_g: 0,
        unverified: true,
      },
      {
        onSuccess: () => setLoggedCount((n) => n + 1),
        onError: () => toast.show(SAVE_ERROR, 'error'),
      },
    );
  };

  const onSaveTemplate = (_meal: Meal, name: string, mealLogs: FoodLog[]) => {
    templates
      .saveMeal(name, mealLogs)
      .then(() => toast.show('Template saved.', 'success'))
      .catch(() => toast.show(SAVE_ERROR, 'error'));
  };

  const onApplyTemplate = (meal: Meal, templateId: string) => {
    applyTemplate.mutate(
      { templateId, meal },
      {
        onSuccess: ({ skipped }) => {
          if (skipped > 0) {
            toast.show(
              `${skipped} ${skipped === 1 ? 'item was' : 'items were'} skipped (food no longer available).`,
              'info',
            );
          }
        },
        onError: () => toast.show(SAVE_ERROR, 'error'),
      },
    );
  };

  const startEdit = (log: FoodLog) => {
    setEditDraft({ id: log.id, qty: log.qty });
    dialog.open({ edit: log.id });
  };

  const saveEdit = () => {
    if (!editing) return;
    const { qty, grams, kcal, protein_g, fat_g, carbs_g } = scaleLog(editing, editQty);
    update.mutate(
      { id: editing.id, patch: { qty, grams, kcal, protein_g, fat_g, carbs_g } },
      { onError: () => toast.show(SAVE_ERROR, 'error') },
    );
    closeEdit();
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
        ) : hideKcal ? (
          <p className="text-center text-xl" data-testid="logged-summary">
            {rows.length} {rows.length === 1 ? 'food' : 'foods'} logged
          </p>
        ) : (
          <p className="text-[40px] tabular-nums" aria-label="kcal eaten">
            {Math.round(totals.kcal)} <span className="text-sm">kcal eaten</span>
          </p>
        )}
        {hideKcal && rows.length > 0 && (
          <p className="text-sm text-muted dark:text-muted-dark" data-testid="macro-summary">
            Protein {Math.round(totals.protein_g)} g · Fat {Math.round(totals.fat_g)} g · Carbs{' '}
            {Math.round(totals.carbs_g)} g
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
          hideKcal={hideKcal}
          onQuickAdd={onQuickAdd}
          onSaveTemplate={onSaveTemplate}
          onAdd={(m) => dialog.open({ add: m })}
          onEdit={startEdit}
          onDelete={(l) =>
            remove.mutate(l.id, {
              onError: () => toast.show("Couldn't delete. Check internet and try again.", 'error'),
            })
          }
        />
      ))}

      <CopyYesterdayButton date={date} existingCount={rows.length} />

      <DayCompleteToggle date={date} />

      <AddFoodSheet
        meal={addMeal}
        dietType={dietType}
        userId={userId}
        hideKcal={hideKcal}
        onApplyTemplate={onApplyTemplate}
        onClose={() => dialog.close(['add', 'ftab', 'q', 'scan'])}
        onAdd={onAdd}
        onAddOff={onAddOff}
      />

      <BottomSheet
        open={editing !== null}
        onClose={closeEdit}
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

      {loggedCount > 0 && <SfxWord key={loggedCount} text="LOGGED!" />}

      <footer className="pb-4 text-center">
        <Disclaimer />
      </footer>
    </main>
  );
}
