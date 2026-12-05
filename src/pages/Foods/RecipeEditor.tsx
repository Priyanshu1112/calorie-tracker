import { useState } from 'react';
import { BottomSheet } from '../../components/BottomSheet';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { Input } from '../../components/Input';
import { NumberStepper } from '../../components/NumberStepper';
import { useToast } from '../../components/Toast';
import { useRecipeItems, useRecipeMutations } from '../../hooks/useRecipes';
import { useDraft } from '../../hooks/useDraft';
import { useUrlDialog } from '../../hooks/useUrlDialog';
import type { Recipe } from '../../api/recipes';
import type { FoodCandidate } from '../../lib/foodSearch';
import {
  MAX_SERVINGS,
  MIN_SERVINGS,
  draftNutrition,
  hasOilItem,
  itemNutrition,
  parseCookedWeight,
  recipeFoodRow,
  saveState,
} from '../../lib/recipeBuilder';
import type { DraftItem } from '../../lib/recipeBuilder';
import { FoodPicker } from '../Today/AddFoodSheet';
import { FoodQtyForm } from '../Today/FoodQtyForm';
import type { QtyChoice } from '../Today/FoodQtyForm';
import { OilStep } from './OilStep';

type Sheet = { kind: 'ingredient' } | { kind: 'oil' } | { kind: 'edit'; id: string } | null;

/** Loads the ingredients of an existing recipe, then shows the editor. */
export function RecipeEditor({
  recipe,
  dietType,
  userId,
  hideKcal,
  onClose,
}: {
  /** null = new recipe. */
  recipe: Recipe | null;
  dietType: string;
  userId: string;
  hideKcal: boolean;
  onClose: () => void;
}) {
  const loaded = useRecipeItems(recipe?.id ?? null);

  if (recipe && loaded.isError) {
    return (
      <div className="flex flex-col gap-3">
        <p className="text-danger">Couldn't load. Check internet and try again.</p>
        <Button variant="secondary" onClick={onClose}>
          Back
        </Button>
      </div>
    );
  }
  if (recipe && !loaded.data) return <p aria-live="polite">Loading…</p>;

  const rows = loaded.data ?? [];
  const items: DraftItem[] = rows.flatMap(({ item, food }) =>
    food ? [{ id: item.id, food, qty: item.qty, unit: item.unit, grams: item.grams }] : [],
  );
  return (
    <EditorBody
      recipe={recipe}
      initialItems={items}
      droppedCount={rows.length - items.length}
      dietType={dietType}
      userId={userId}
      hideKcal={hideKcal}
      onClose={onClose}
    />
  );
}

const fmt = (n: number): string => String(n);

function EditorBody({
  recipe,
  initialItems,
  droppedCount,
  dietType,
  userId,
  hideKcal,
  onClose,
}: {
  recipe: Recipe | null;
  initialItems: DraftItem[];
  droppedCount: number;
  dietType: string;
  userId: string;
  hideKcal: boolean;
  onClose: () => void;
}) {
  const toast = useToast();
  const { save } = useRecipeMutations();
  // The whole editor is a draft in sessionStorage (ingredient amounts are health data), so a
  // reload keeps it; cleared on save or Back. New recipes keep their generated ids in the draft.
  const [initialIds] = useState(() => ({
    recipeId: recipe?.id ?? crypto.randomUUID(),
    foodId: recipe?.user_food_id ?? crypto.randomUUID(),
  }));
  const [draft, setDraft, clearDraft] = useDraft(`recipe:${recipe?.id ?? 'new'}`, {
    ...initialIds,
    name: recipe?.name ?? '',
    servings: recipe?.servings ?? 2,
    items: initialItems,
    oilAnswered: recipe?.oil_answered ?? false,
    cookedText: recipe?.cooked_weight_g != null ? String(recipe.cooked_weight_g) : '',
  });
  const { recipeId, foodId, name, servings, items, oilAnswered, cookedText } = draft;
  const setName = (v: string) => setDraft((d) => ({ ...d, name: v }));
  const setServings = (v: number) => setDraft((d) => ({ ...d, servings: v }));
  const setItems = (f: (prev: DraftItem[]) => DraftItem[]) =>
    setDraft((d) => ({ ...d, items: f(d.items) }));
  const setOilAnswered = (v: boolean) => setDraft((d) => ({ ...d, oilAnswered: v }));
  const setCookedText = (v: string) => setDraft((d) => ({ ...d, cookedText: v }));
  const cancel = () => {
    clearDraft();
    onClose();
  };

  // Open sheet in the URL: ?rsheet=ingredient | oil | edit:<item id>.
  const url = useUrlDialog();
  const rsheet = url.params.get('rsheet');
  const sheet: Sheet =
    rsheet === 'ingredient' || rsheet === 'oil'
      ? { kind: rsheet }
      : rsheet?.startsWith('edit:')
        ? { kind: 'edit', id: rsheet.slice(5) }
        : null;
  const setSheet = (next: Sheet) =>
    next === null
      ? url.close(['rsheet', 'ftab', 'q'])
      : url.open({ rsheet: next.kind === 'edit' ? `edit:${next.id}` : next.kind });

  const cooked = parseCookedWeight(cookedText);
  const oil = hasOilItem(items);
  const answered = oilAnswered || oil;
  const nutrition = draftNutrition(items, servings, cooked.value);
  const state = saveState({
    name,
    items,
    oilAnswered: answered,
    cookedWeightValid: cooked.valid,
    nutrition,
  });
  const editing = items.find((i) => sheet?.kind === 'edit' && i.id === sheet.id) ?? null;

  const addItem = (food: FoodCandidate, c: QtyChoice): boolean => {
    if (recipe?.user_food_id != null && food.kind === 'user' && food.id === recipe.user_food_id) {
      toast.show("A recipe can't contain itself.", 'error');
      return false;
    }
    setItems((prev) => [
      ...prev,
      { id: crypto.randomUUID(), food, qty: c.qty, unit: c.unit, grams: c.grams },
    ]);
    setSheet(null);
    return true;
  };

  const onSave = () => {
    if (!nutrition || !state.canSave) return;
    const food = recipeFoodRow(foodId, name, nutrition);
    save.mutate(
      {
        recipe: {
          id: recipeId,
          name: name.trim(),
          servings,
          cooked_weight_g: cooked.value,
          oil_answered: true,
        },
        items: items.map((i) => ({
          id: i.id,
          food_id: i.food.kind === 'food' ? i.food.id : null,
          user_food_id: i.food.kind === 'user' ? i.food.id : null,
          qty: i.qty,
          unit: i.unit,
          grams: i.grams,
        })),
        food,
      },
      {
        onSuccess: () => {
          toast.show('Recipe saved', 'success');
          clearDraft();
          onClose();
        },
        onError: () => toast.show("Couldn't save. Check internet and try again.", 'error'),
      },
    );
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-2">
        <Button variant="ghost" aria-label="Back to recipes" onClick={cancel}>
          ←
        </Button>
        <h1 className="text-xl">{recipe ? 'Edit recipe' : 'New recipe'}</h1>
      </div>

      {recipe && (
        <p className="text-sm text-muted dark:text-muted-dark">
          Changes apply to food you log from now on. Food you already logged keeps its numbers.
        </p>
      )}
      {droppedCount > 0 && (
        <p role="status" className="text-sm text-warn">
          {droppedCount} {droppedCount === 1 ? 'ingredient is' : 'ingredients are'} no longer
          available and {droppedCount === 1 ? 'was' : 'were'} left out. Saving removes{' '}
          {droppedCount === 1 ? 'it' : 'them'}.
        </p>
      )}

      <section aria-label="Basics" className="flex flex-col gap-3">
        <Input
          label="Name"
          value={name}
          maxLength={80}
          autoComplete="off"
          placeholder="Aloo gobi"
          onChange={(e) => setName(e.target.value)}
        />
        <div className="flex items-center justify-between">
          <span className="text-sm">Servings</span>
          <NumberStepper
            label="Servings"
            value={servings}
            onChange={setServings}
            min={MIN_SERVINGS}
            max={MAX_SERVINGS}
            step={1}
          />
        </div>
      </section>

      <section aria-label="Ingredients" className="flex flex-col gap-2">
        <h2 className="text-xl">Ingredients</h2>
        {items.length === 0 && (
          <p className="text-sm text-muted dark:text-muted-dark">
            Add every ingredient with its amount.
          </p>
        )}
        <ul aria-label="Ingredient list">
          {items.map((i) => {
            const n = itemNutrition(i);
            return (
              <li
                key={i.id}
                className="flex items-center justify-between gap-2 border-t border-muted/20 py-1 first:border-t-0"
              >
                <span className="min-w-0">
                  <span className="block truncate">{i.food.name}</span>
                  <span className="text-sm tabular-nums text-muted dark:text-muted-dark">
                    {i.unit !== 'g' && `${fmt(i.qty)} ${i.unit} · `}
                    {fmt(Math.round(i.grams * 10) / 10)} g{!hideKcal && ` · ${n.kcal} kcal`}
                  </span>
                </span>
                <span className="flex shrink-0">
                  <Button
                    variant="ghost"
                    aria-label={`Edit ${i.food.name}`}
                    onClick={() => setSheet({ kind: 'edit', id: i.id })}
                  >
                    Edit
                  </Button>
                  <Button
                    variant="ghost"
                    aria-label={`Remove ${i.food.name}`}
                    onClick={() => setItems((prev) => prev.filter((x) => x.id !== i.id))}
                  >
                    ✕
                  </Button>
                </span>
              </li>
            );
          })}
        </ul>
        <Button variant="secondary" onClick={() => setSheet({ kind: 'ingredient' })}>
          + Add ingredient
        </Button>
      </section>

      <OilStep
        answered={answered}
        hasOilItem={oil}
        onNoOil={() => setOilAnswered(true)}
        onAddOil={() => setSheet({ kind: 'oil' })}
      />

      <section aria-label="Cooked weight" className="flex flex-col gap-1">
        <Input
          label="Cooked weight in grams (optional)"
          type="number"
          inputMode="decimal"
          min={1}
          value={cookedText}
          error={cooked.valid ? undefined : 'Enter a weight in grams, or leave it empty.'}
          onChange={(e) => setCookedText(e.target.value)}
        />
        <p className="text-sm text-muted dark:text-muted-dark">
          Weigh the whole cooked dish (without the pot) for the most accurate per-gram values.
        </p>
      </section>

      <Card aria-label="Recipe summary" role="region" className="flex flex-col gap-2">
        <h2 className="text-xl">Summary</h2>
        {nutrition ? (
          <>
            {!hideKcal && (
              <p className="tabular-nums">
                Total: <strong>{nutrition.total.kcal} kcal</strong>
              </p>
            )}
            <p className="tabular-nums">
              Per serving: {!hideKcal && <strong>{nutrition.perServing.kcal} kcal · </strong>}P{' '}
              {nutrition.perServing.protein} g · F {nutrition.perServing.fat} g · C{' '}
              {nutrition.perServing.carbs} g
            </p>
            <p className="tabular-nums text-sm text-muted dark:text-muted-dark">
              Per 100 g: {!hideKcal && `${nutrition.per100g.kcal} kcal · `}P{' '}
              {nutrition.per100g.protein} g · F {nutrition.per100g.fat} g · C{' '}
              {nutrition.per100g.carbs} g
            </p>
            <p className="text-sm text-muted dark:text-muted-dark">
              1 serving is about {Math.round(nutrition.servingGrams)} g.
            </p>
          </>
        ) : (
          <p className="text-sm text-muted dark:text-muted-dark">
            Add an ingredient to see the numbers.
          </p>
        )}
        {state.problem === 'too_dense' && (
          <p role="alert" className="text-sm text-danger">
            The cooked weight looks too low for these ingredients. Check it and try again.
          </p>
        )}
      </Card>

      <Button needsInternet loading={save.isPending} disabled={!state.canSave} onClick={onSave}>
        Save recipe
      </Button>

      <BottomSheet
        open={sheet?.kind === 'ingredient'}
        onClose={() => setSheet(null)}
        title="Add ingredient"
      >
        <FoodPicker
          dietType={dietType}
          userId={userId}
          hideKcal={hideKcal}
          submitLabel="Add ingredient"
          onPick={(food, c) => void addItem(food, c)}
        />
      </BottomSheet>

      <BottomSheet
        open={sheet?.kind === 'oil'}
        onClose={() => setSheet(null)}
        title="Add oil or ghee"
      >
        <FoodPicker
          dietType={dietType}
          userId={userId}
          hideKcal={hideKcal}
          submitLabel="Add ingredient"
          initialQuery="oil"
          preferredUnit="tbsp"
          onPick={(food, c) => {
            if (addItem(food, c)) setOilAnswered(true);
          }}
        />
      </BottomSheet>

      <BottomSheet
        open={editing !== null}
        onClose={() => setSheet(null)}
        title={editing?.food.name ?? 'Edit ingredient'}
      >
        {editing && (
          <FoodQtyForm
            food={editing.food}
            initial={{ qty: editing.qty, unit: editing.unit }}
            hideKcal={hideKcal}
            submitLabel="Update"
            onBack={() => setSheet(null)}
            onSubmit={(c) => {
              setItems((prev) =>
                prev.map((x) =>
                  x.id === editing.id ? { ...x, qty: c.qty, unit: c.unit, grams: c.grams } : x,
                ),
              );
              setSheet(null);
            }}
          />
        )}
      </BottomSheet>
    </div>
  );
}
