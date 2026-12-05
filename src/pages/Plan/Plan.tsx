import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { Disclaimer } from '../../components/Disclaimer';
import { useToast } from '../../components/Toast';
import { useMealPlanMutations, usePlanLogging, usePlanState } from '../../hooks/useMealPlan';
import { addDays, daysBetween } from '../../lib/dates';
import { shortDate } from '../../hooks/useWorkout';
import { hasEnoughFoods, itemFromRow, NOT_ENOUGH_FOODS } from '../../lib/planBuild';
import type { RowItem } from '../../lib/planBuild';
import { mealShares, swapOptions } from '../../lib/mealPlan';
import type { Meal } from '../../lib/mealPlan';
import { DOCTOR_MESSAGE, HELPLINE_MESSAGE } from '../../lib/safety';
import { PublishThisPlan } from '../Diets/PublishDietSheet';
import { PlanDay } from './PlanDay';
import { SwapSheet } from './SwapSheet';

const DAY_NAMES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;
const SAVE_ERROR = "Couldn't save. Check internet and try again.";
export const PLAN_COPY =
  'A suggested day built from foods you eat. Swap anything. Not medical advice.';

export default function Plan() {
  const state = usePlanState();
  return (
    <main className="mx-auto flex max-w-xl flex-col gap-4 px-4 pb-24 pt-4 text-text dark:text-text-dark">
      <h1 className="text-xl">Meal plan</h1>
      {state.status === 'loading' && <p>Loading…</p>}
      {state.status === 'error' && <p>Couldn't load. Check internet and refresh.</p>}
      {state.status === 'flagged' && (
        <Card className="flex flex-col gap-3">
          <p role="status">{DOCTOR_MESSAGE}</p>
          <p>{HELPLINE_MESSAGE}</p>
        </Card>
      )}
      {state.status === 'no-target' && (
        <Card className="flex flex-col gap-3">
          <p>Set your targets first to get a suggested plan.</p>
          <Link
            to="/settings"
            className="flex min-h-[44px] items-center justify-center rounded-card bg-primary px-4 font-semibold text-[#0B0F14]"
          >
            Go to Settings
          </Link>
        </Card>
      )}
      {state.status === 'ready' && <ReadyPlan state={state} />}
      {state.status !== 'flagged' && <Disclaimer />}
    </main>
  );
}

function ReadyPlan({
  state,
}: {
  state: Extract<ReturnType<typeof usePlanState>, { status: 'ready' }>;
}) {
  const toast = useToast();
  const { generate, swap } = useMealPlanMutations(state.userId, state.weekStart);
  const logging = usePlanLogging();
  const { source, stored } = state;

  // Open on today's tab when today is in the plan's week, else Monday.
  const todayIndex = stored ? daysBetween(stored.plan.week_start, state.today) : 0;
  const [day, setDay] = useState(0);
  const [picked, setPicked] = useState(false);
  useEffect(() => {
    if (!picked) setDay(todayIndex >= 0 && todayIndex <= 6 ? todayIndex : 0);
  }, [picked, todayIndex]);
  const [swapping, setSwapping] = useState<RowItem | null>(null);

  const rows = useMemo(() => (stored?.items ?? []).map(itemFromRow), [stored]);
  const dayItems = rows.filter((r) => r.dayIndex === day);
  const enough = source
    ? hasEnoughFoods(source.foods, mealShares(source.history), state.diet)
    : null;
  // Same-meal alternatives, minus foods already in that meal of the day (no doubled items).
  const options = useMemo(() => {
    if (!swapping || !source) return [];
    return swapOptions({ item: swapping, foods: source.foods, diet: state.diet, limit: 10 })
      .filter((o) => !dayItems.some((i) => i.meal === o.meal && i.foodKey === o.foodKey))
      .slice(0, 3);
  }, [swapping, source, state.diet, dayItems]);

  if (state.loadFailed) return <p>Couldn't load. Check internet and refresh.</p>;
  if (!source || stored === undefined) return <p>Loading…</p>;

  function make() {
    generate.mutate(
      {
        target: state.target,
        diet: state.diet,
        source: source as NonNullable<typeof source>,
        replaceId: stored?.plan.id ?? null,
      },
      { onError: () => toast.show(SAVE_ERROR, 'error') },
    );
  }

  const dateOf = (dayIndex: number) =>
    stored ? addDays(stored.plan.week_start, dayIndex) : state.weekStart;

  function log(entries: RowItem[], what: string) {
    if (!source) return;
    logging.mutate(
      {
        items: entries.map((item) => ({ item, date: dateOf(item.dayIndex) })),
        foods: source.foods,
        meta: source.meta,
      },
      {
        onSuccess: () => toast.show(`Logged ${what}.`, 'success'),
        onError: (e) =>
          toast.show(
            e instanceof Error && e.message === 'FOOD_GONE'
              ? 'That food is gone from your list. Swap it first.'
              : SAVE_ERROR,
            'error',
          ),
      },
    );
  }

  if (!stored) {
    return (
      <>
        <p>{PLAN_COPY}</p>
        {enough === false ? (
          <Card>
            <p>{NOT_ENOUGH_FOODS}</p>
          </Card>
        ) : (
          <Button needsInternet loading={generate.isPending} onClick={make}>
            Make this week's plan
          </Button>
        )}
        <Link
          to="/diets"
          className="flex min-h-[44px] items-center justify-center rounded-card border border-muted/40 bg-surface px-4 dark:bg-surface-dark"
        >
          Browse posted diets
        </Link>
      </>
    );
  }

  return (
    <>
      <p>{PLAN_COPY}</p>
      <div role="tablist" aria-label="Plan days" className="flex gap-0.5">
        {DAY_NAMES.map((name, i) => (
          <button
            key={name}
            type="button"
            role="tab"
            aria-selected={day === i}
            onClick={() => {
              setPicked(true);
              setDay(i);
            }}
            className={`min-h-[44px] flex-1 rounded-card px-0 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ${day === i ? 'bg-primary font-semibold text-[#0B0F14]' : 'bg-surface dark:bg-surface-dark'}`}
          >
            {name}
          </button>
        ))}
      </div>
      <p className="text-sm text-muted dark:text-muted-dark">{shortDate(dateOf(day))}</p>
      <PlanDay
        items={dayItems}
        target={{
          kcal: stored.plan.target_kcal,
          protein_g: stored.plan.target_protein_g,
          fat_g: stored.plan.target_fat_g,
          carbs_g: stored.plan.target_carbs_g,
        }}
        hideKcal={false}
        onSwap={setSwapping}
        onLogItem={(it) => log([it], it.name)}
        onLogMeal={(meal: Meal, items) => log(items, meal)}
      />
      <Link
        to="/plan/grocery"
        className="flex min-h-[44px] items-center justify-center rounded-card border border-muted/40 bg-surface px-4 dark:bg-surface-dark"
      >
        Grocery list
      </Link>
      <Link
        to="/diets"
        className="flex min-h-[44px] items-center justify-center rounded-card border border-muted/40 bg-surface px-4 dark:bg-surface-dark"
      >
        Browse posted diets
      </Link>
      <PublishThisPlan rows={stored.items} defaultDiet={state.diet} />
      <Button
        variant="secondary"
        needsInternet
        loading={generate.isPending}
        disabled={enough === false}
        onClick={make}
      >
        Make a new plan
      </Button>
      {enough === false && <p className="text-sm">{NOT_ENOUGH_FOODS}</p>}
      <SwapSheet
        item={swapping}
        options={options}
        hideKcal={false}
        onClose={() => setSwapping(null)}
        onPick={(opt) => {
          const target = swapping;
          setSwapping(null);
          if (!target) return;
          swap.mutate(
            { id: target.id, item: { ...opt, meal: target.meal } },
            { onError: () => toast.show(SAVE_ERROR, 'error') },
          );
        }}
      />
    </>
  );
}
