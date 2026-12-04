import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { MEAL_LABEL } from '../../lib/foodSearch';
import { PLAN_MEALS } from '../../lib/mealPlan';
import type { Meal, PlanMiss, PlanTarget } from '../../lib/mealPlan';
import { dayFromItems } from '../../lib/planBuild';
import type { RowItem } from '../../lib/planBuild';

const MISS_WORD: Record<PlanMiss, string> = {
  kcal: 'calories',
  protein: 'protein',
  fat: 'fat',
  carbs: 'carbs',
};

export function PlanDay({
  items,
  target,
  hideKcal,
  onSwap,
  onLogItem,
  onLogMeal,
}: {
  items: RowItem[];
  target: PlanTarget;
  hideKcal: boolean;
  onSwap: (item: RowItem) => void;
  onLogItem: (item: RowItem) => void;
  onLogMeal: (meal: Meal, items: RowItem[]) => void;
}) {
  const day = dayFromItems(items, target);
  return (
    <div className="flex flex-col gap-4">
      <Card className="flex flex-col gap-1">
        <h2 className="text-xl">Day total</h2>
        <p className="tabular-nums">
          {hideKcal ? '' : `${day.totals.kcal} of ${target.kcal} kcal · `}
          {day.totals.protein_g} of {target.protein_g} g protein
        </p>
        <p className="text-sm tabular-nums text-muted dark:text-muted-dark">
          Fat {day.totals.fat_g} of {target.fat_g} g · Carbs {day.totals.carbs_g} of{' '}
          {target.carbs_g} g
        </p>
        {!day.fits && (
          <p role="status">
            This day is a bit off your targets ({day.misses.map((m) => MISS_WORD[m]).join(', ')}).
            Try a swap.
          </p>
        )}
      </Card>
      {PLAN_MEALS.map((meal) => {
        const mealItems = items.filter((i) => i.meal === meal);
        if (mealItems.length === 0) return null;
        return (
          <Card
            key={meal}
            role="region"
            aria-label={MEAL_LABEL[meal]}
            className="flex flex-col gap-2"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-xl">{MEAL_LABEL[meal]}</h2>
              <Button
                variant="secondary"
                needsInternet
                aria-label={`Log all ${MEAL_LABEL[meal]}`}
                onClick={() => onLogMeal(meal, mealItems)}
              >
                Log this meal
              </Button>
            </div>
            <ul aria-label={`${MEAL_LABEL[meal]} items`}>
              {mealItems.map((it) => (
                <li
                  key={it.id}
                  className="flex items-center justify-between gap-2 border-t border-muted/20 py-1 first:border-t-0"
                >
                  <button
                    type="button"
                    aria-label={`Swap ${it.name}`}
                    onClick={() => onSwap(it)}
                    className="min-h-[44px] min-w-0 flex-1 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
                  >
                    <span className="block truncate">{it.name}</span>
                    <span className="block text-sm text-muted dark:text-muted-dark">
                      {it.qty} {it.unit}
                      {hideKcal ? '' : ` · ${Math.round(it.kcal)} kcal`}
                    </span>
                  </button>
                  <Button
                    variant="ghost"
                    needsInternet
                    aria-label={`Log ${it.name}`}
                    onClick={() => onLogItem(it)}
                  >
                    Log this
                  </Button>
                </li>
              ))}
            </ul>
          </Card>
        );
      })}
    </div>
  );
}
