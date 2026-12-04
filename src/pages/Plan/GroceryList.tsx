import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { Disclaimer } from '../../components/Disclaimer';
import { useToast } from '../../components/Toast';
import { usePlanState } from '../../hooks/useMealPlan';
import { groceryList } from '../../lib/mealPlan';
import { groceryText, itemFromRow } from '../../lib/planBuild';
import { DOCTOR_MESSAGE, HELPLINE_MESSAGE } from '../../lib/safety';

export default function GroceryList() {
  const state = usePlanState();
  const toast = useToast();
  // Ticks live in component state only (no table).
  const [ticked, setTicked] = useState<ReadonlySet<string>>(new Set());

  const lines = useMemo(() => {
    if (state.status !== 'ready' || !state.stored || !state.source) return [];
    const byDay = [0, 1, 2, 3, 4, 5, 6].map((d) => {
      const items = state.stored?.items.filter((r) => r.day_index === d).map(itemFromRow) ?? [];
      return {
        items,
        totals: { kcal: 0, protein_g: 0, fat_g: 0, carbs_g: 0 },
        fits: true,
        misses: [],
      };
    });
    return groceryList(byDay, state.source.foods);
  }, [state]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(groceryText(lines));
      toast.show('List copied.', 'success');
    } catch {
      toast.show("Couldn't copy the list.", 'error');
    }
  }

  const toggle = (key: string) =>
    setTicked((cur) => {
      const next = new Set(cur);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  return (
    <main className="mx-auto flex max-w-xl flex-col gap-4 px-4 pb-24 pt-4 text-text dark:text-text-dark">
      <Link to="/plan" className="flex min-h-[44px] items-center underline">
        Back to meal plan
      </Link>
      <h1 className="text-xl">Grocery list</h1>
      {state.status === 'loading' && <p>Loading…</p>}
      {state.status === 'error' && <p>Couldn't load. Check internet and refresh.</p>}
      {state.status === 'flagged' && (
        <>
          <p role="status">{DOCTOR_MESSAGE}</p>
          <p>{HELPLINE_MESSAGE}</p>
        </>
      )}
      {state.status === 'no-target' && <p>Set your targets first to get a suggested plan.</p>}
      {state.status === 'ready' && state.stored === null && (
        <p>No plan for this week yet. Make one first.</p>
      )}
      {state.status === 'ready' && state.stored && (
        <Card className="flex flex-col gap-2">
          <p className="text-sm text-muted dark:text-muted-dark">For the 7 days of this plan.</p>
          <ul aria-label="Grocery items">
            {lines.map((l) => (
              <li key={l.foodKey} className="border-t border-muted/20 first:border-t-0">
                <label className="flex min-h-[44px] items-center gap-3">
                  <input
                    type="checkbox"
                    checked={ticked.has(l.foodKey)}
                    onChange={() => toggle(l.foodKey)}
                    className="h-5 w-5"
                  />
                  <span className={ticked.has(l.foodKey) ? 'line-through opacity-60' : ''}>
                    {l.name} — {l.grams} g
                  </span>
                </label>
              </li>
            ))}
          </ul>
          <Button variant="secondary" onClick={() => void copy()}>
            Copy list
          </Button>
        </Card>
      )}
      <Disclaimer />
    </main>
  );
}
