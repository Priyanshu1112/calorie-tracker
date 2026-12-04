import { useState } from 'react';
import { Button } from '../../components/Button';
import { NumberStepper } from '../../components/NumberStepper';
import { Select } from '../../components/Select';
import { availableUnits } from '../../lib/units';
import { entryNutrition } from '../../lib/foodSearch';
import type { FoodCandidate } from '../../lib/foodSearch';

export interface QtyChoice {
  qty: number;
  unit: string;
  grams: number;
  kcal: number;
  protein_g: number;
  fat_g: number;
  carbs_g: number;
}

const isMetric = (unit: string) => unit === 'g' || unit === 'ml';

/** Stepper limits per unit: grams/ml move in 10s, household units in halves. */
export function stepperFor(unit: string) {
  return isMetric(unit)
    ? { min: 10, max: 5000, step: 10, start: 100 }
    : { min: 0.5, max: 50, step: 0.5, start: 1 };
}

export function FoodQtyForm({
  food,
  onSubmit,
  onBack,
  initial,
  preferredUnit,
  hideKcal = false,
  submitLabel = 'Add',
  hideTitle = false,
}: {
  food: FoodCandidate;
  onSubmit: (choice: QtyChoice) => void;
  onBack: () => void;
  /** Prefill (Recent tab): the qty and unit used last time, if this food still offers that unit. */
  initial?: { qty: number; unit: string };
  /** Unit selected first when the food offers it and there is no prefill. */
  preferredUnit?: string;
  /** Safety-flagged users never see calorie numbers. */
  hideKcal?: boolean;
  submitLabel?: string;
  /** The caller already shows the food name (scan product card). */
  hideTitle?: boolean;
}) {
  const units = availableUnits(food.portions);
  const prefill =
    initial && units.some((u) => u === initial.unit)
      ? { unit: initial.unit, qty: initial.qty }
      : null;
  const preferred = preferredUnit && units.some((u) => u === preferredUnit) ? preferredUnit : null;
  const firstUnit = prefill?.unit ?? preferred ?? units.find((u) => u !== 'g') ?? 'g';
  const [unit, setUnit] = useState<string>(firstUnit);
  const [qty, setQty] = useState(prefill?.qty ?? stepperFor(firstUnit).start);
  const lim = stepperFor(unit);
  const n = entryNutrition(food, qty, unit);

  const changeUnit = (u: string) => {
    setUnit(u);
    setQty(stepperFor(u).start);
  };

  return (
    <div className="flex flex-col gap-4">
      {!hideTitle && (
        <div>
          <h3 className="text-xl">{food.name}</h3>
          {food.name_hi && (
            <p className="text-sm text-muted dark:text-muted-dark">{food.name_hi}</p>
          )}
        </div>
      )}
      <Select
        label="Unit"
        value={unit}
        onChange={(e) => changeUnit(e.target.value)}
        options={units.map((u) => ({ value: u, label: u }))}
      />
      <div className="flex items-center justify-between">
        <span className="text-sm">Quantity</span>
        <NumberStepper
          label="Quantity"
          value={qty}
          onChange={setQty}
          min={lim.min}
          max={lim.max}
          step={lim.step}
        />
      </div>
      {!hideKcal && (
        <p className="text-center text-[28px] tabular-nums" aria-live="polite">
          {n ? n.kcal : 0} kcal
        </p>
      )}
      <div className="flex gap-2">
        <Button variant="secondary" onClick={onBack} className="flex-1">
          Back
        </Button>
        <Button
          className="flex-1"
          needsInternet
          disabled={!n}
          onClick={() => {
            if (n) onSubmit({ qty, unit, ...n });
          }}
        >
          {submitLabel}
        </Button>
      </div>
    </div>
  );
}
