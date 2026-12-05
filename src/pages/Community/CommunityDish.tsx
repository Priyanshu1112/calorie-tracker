import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { Disclaimer } from '../../components/Disclaimer';
import { useToast } from '../../components/Toast';
import { communityErrorCode } from '../../api/community';
import {
  useCommunityDish,
  useCommunityItems,
  useCommunityMutations,
  useHideKcal,
  useMyRating,
} from '../../hooks/useCommunityDish';
import {
  ESTIMATED_LABEL,
  accuracyText,
  communityLabel,
  communityMessage,
  dishNutritionFor,
  servingGrams,
} from '../../lib/community';
import type { DishNutrition } from '../../lib/community';
import { CommentList } from './CommentList';
import { ReportSheet, useReportParam } from './ReportSheet';

function NutritionRow({
  title,
  n,
  hideKcal,
}: {
  title: string;
  n: DishNutrition;
  hideKcal: boolean;
}) {
  return (
    <div className="flex flex-col gap-1">
      <h3 className="text-sm text-muted dark:text-muted-dark">{title}</h3>
      <p className="tabular-nums">
        {!hideKcal && <span className="text-xl font-semibold">{n.kcal} kcal · </span>}P{' '}
        {n.protein_g} g · F {n.fat_g} g · C {n.carbs_g} g
      </p>
    </div>
  );
}

function RateAccuracy({ dishId }: { dishId: string }) {
  const toast = useToast();
  const mine = useMyRating(dishId);
  const { rate } = useCommunityMutations();
  const [error, setError] = useState<string | null>(null);
  const current = mine.data ?? 0;
  return (
    <section aria-label="Rate accuracy" className="flex flex-col gap-2">
      <h2 className="text-xl">Rate accuracy</h2>
      <p className="text-sm">How close are these numbers to the real dish?</p>
      <div role="group" aria-label="Accuracy stars" className="flex">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            aria-label={`${n} ${n === 1 ? 'star' : 'stars'}`}
            aria-pressed={current === n}
            disabled={rate.isPending}
            onClick={() => {
              setError(null);
              rate.mutate(
                { dishId, accuracy: n },
                {
                  onSuccess: () => toast.show('Thanks for rating', 'success'),
                  onError: (err) => setError(communityMessage(communityErrorCode(err.message))),
                },
              );
            }}
            className={`inline-flex h-11 w-11 items-center justify-center rounded-card text-2xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ${n <= current ? 'text-primary' : 'text-muted dark:text-muted-dark'}`}
          >
            {n <= current ? '★' : '☆'}
          </button>
        ))}
      </div>
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
    </section>
  );
}

export default function CommunityDish() {
  const { id = '' } = useParams<{ id: string }>();
  const toast = useToast();
  const hideKcal = useHideKcal();
  const dish = useCommunityDish(id);
  const items = useCommunityItems(id);
  const { copy } = useCommunityMutations();
  const report = useReportParam(['dish']);
  const reporting = report.target !== null;
  const setReporting = (on: boolean) =>
    on ? report.open({ dishId: d.id }) : report.close();

  if (dish.isPending) return <p className="p-4">Loading…</p>;
  if (dish.isError) {
    return <p className="p-4">Couldn't load this dish. Check internet and refresh.</p>;
  }
  const d = dish.data;
  if (!d) {
    return (
      <main className="mx-auto flex max-w-xl flex-col gap-4 px-4 pt-4">
        <Link to="/foods" className="flex min-h-[44px] items-center underline">
          Back to Foods
        </Link>
        <p>This dish is no longer available.</p>
      </main>
    );
  }

  const rows = items.data ?? [];
  const grams = rows.map((r) => r.grams);
  const perServing = dishNutritionFor(d, servingGrams(d, grams));
  const per100: DishNutrition = {
    kcal: Math.round(d.kcal_100g),
    protein_g: Math.round(d.protein_100g * 10) / 10,
    fat_g: Math.round(d.fat_100g * 10) / 10,
    carbs_g: Math.round(d.carbs_100g * 10) / 10,
  };

  return (
    <main className="mx-auto flex max-w-xl flex-col gap-4 px-4 pb-8 pt-4">
      <Link to="/foods" className="flex min-h-[44px] items-center underline">
        Back to Foods
      </Link>
      <h1 className="text-[28px] font-semibold">{d.name}</h1>
      <div className="flex flex-col gap-1 text-sm text-muted dark:text-muted-dark">
        <p>{communityLabel(d)}</p>
        <p>{ESTIMATED_LABEL}</p>
        <p>{accuracyText(d)}</p>
      </div>
      {d.is_mine && d.hidden && (
        <p role="status" className="rounded-card border border-warn p-3">
          Hidden pending review.
        </p>
      )}

      <Card aria-label="Nutrition" role="region" className="flex flex-col gap-3">
        <h2 className="text-xl">Nutrition</h2>
        <NutritionRow
          title={`Per serving (${Math.round(servingGrams(d, grams))} g)`}
          n={perServing}
          hideKcal={hideKcal}
        />
        <NutritionRow title="Per 100 g" n={per100} hideKcal={hideKcal} />
      </Card>

      <Card aria-label="Ingredients" role="region" className="flex flex-col gap-2">
        <h2 className="text-xl">Ingredients</h2>
        {items.isError && (
          <p className="text-sm text-danger">Couldn't load. Check internet and refresh.</p>
        )}
        <ul aria-label="Ingredient list">
          {rows.map((r) => (
            <li
              key={r.id}
              className="flex justify-between gap-2 border-t border-muted/20 py-1 first:border-t-0"
            >
              <span className="min-w-0">{r.name_snapshot}</span>
              <span className="whitespace-nowrap tabular-nums">{Math.round(r.grams)} g</span>
            </li>
          ))}
        </ul>
      </Card>

      {!d.hidden && (
        <Button
          needsInternet
          loading={copy.isPending}
          onClick={() =>
            copy.mutate(d.id, {
              onSuccess: () => toast.show('Added to your recipes', 'success'),
              onError: (err) =>
                toast.show(communityMessage(communityErrorCode(err.message)), 'error'),
            })
          }
        >
          Copy to my recipes
        </Button>
      )}

      {!d.is_mine && !d.hidden && <RateAccuracy dishId={d.id} />}

      <CommentList dishId={d.id} canComment={!d.hidden} />

      {!d.is_mine && !d.hidden && (
        <Button variant="secondary" onClick={() => setReporting(true)}>
          Report this dish
        </Button>
      )}
      <ReportSheet
        target={reporting ? { dishId: d.id } : null}
        onClose={() => setReporting(false)}
      />
      <Disclaimer />
    </main>
  );
}
