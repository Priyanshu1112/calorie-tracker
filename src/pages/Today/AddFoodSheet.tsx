import { useEffect, useState } from 'react';
import { BottomSheet } from '../../components/BottomSheet';
import { Input } from '../../components/Input';
import { useFoodSearch } from '../../hooks/useFoodSearch';
import { MEAL_LABEL } from '../../lib/foodSearch';
import type { FoodCandidate, Meal } from '../../lib/foodSearch';
import { FoodQtyForm } from './FoodQtyForm';
import type { QtyChoice } from './FoodQtyForm';

const SEARCH_ID = 'add-food-search';

export function AddFoodSheet({
  meal,
  dietType,
  onClose,
  onAdd,
}: {
  meal: Meal | null;
  dietType: string;
  onClose: () => void;
  onAdd: (meal: Meal, food: FoodCandidate, choice: QtyChoice) => void;
}) {
  return (
    <BottomSheet
      open={meal !== null}
      onClose={onClose}
      title={meal ? `Add to ${MEAL_LABEL[meal]}` : 'Add food'}
    >
      {meal && <SheetBody meal={meal} dietType={dietType} onAdd={onAdd} onClose={onClose} />}
    </BottomSheet>
  );
}

function SheetBody({
  meal,
  dietType,
  onAdd,
  onClose,
}: {
  meal: Meal;
  dietType: string;
  onAdd: (meal: Meal, food: FoodCandidate, choice: QtyChoice) => void;
  onClose: () => void;
}) {
  const [text, setText] = useState('');
  const [picked, setPicked] = useState<FoodCandidate | null>(null);
  const { results, searching, isError, hasQuery } = useFoodSearch(text, dietType);

  // BottomSheet moves focus to its panel after mount, so focus the search box one frame later.
  useEffect(() => {
    const id = window.requestAnimationFrame(() => document.getElementById(SEARCH_ID)?.focus());
    return () => window.cancelAnimationFrame(id);
  }, []);

  if (picked) {
    return (
      <FoodQtyForm
        food={picked}
        onBack={() => setPicked(null)}
        onSubmit={(choice) => {
          onAdd(meal, picked, choice);
          onClose();
        }}
      />
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <Input
        label="Search food"
        type="search"
        id={SEARCH_ID}
        autoComplete="off"
        placeholder="Dal, roti, paneer…"
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
      {!hasQuery && (
        <p className="text-sm text-muted dark:text-muted-dark">Type a food name to search.</p>
      )}
      {isError && (
        <p className="text-sm text-danger">Couldn't search. Check internet and try again.</p>
      )}
      {hasQuery && !isError && !searching && results.length === 0 && (
        <p className="text-sm text-muted dark:text-muted-dark">No food found.</p>
      )}
      <ul aria-label="Search results" className="flex flex-col gap-1">
        {results.map((f) => (
          <li key={`${f.kind}-${f.id}`}>
            <button
              type="button"
              onClick={() => setPicked(f)}
              className="flex min-h-[44px] w-full items-center justify-between gap-2 rounded-card px-3 py-2 text-left hover:bg-surface focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary dark:hover:bg-surface-dark"
            >
              <span className="flex flex-col">
                <span>
                  {f.name}
                  {f.verified && (
                    <span aria-label="Verified" title="Verified" className="ml-1 text-primary">
                      ✓
                    </span>
                  )}
                  {f.estimated && (
                    <span className="ml-2 rounded-full bg-surface px-2 py-0.5 text-xs text-muted dark:bg-surface-dark dark:text-muted-dark">
                      Estimated
                    </span>
                  )}
                </span>
                {f.name_hi && (
                  <span className="text-sm text-muted dark:text-muted-dark">{f.name_hi}</span>
                )}
              </span>
              <span className="whitespace-nowrap text-sm tabular-nums text-muted dark:text-muted-dark">
                {Math.round(f.per100.kcal)} kcal/100 g
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
