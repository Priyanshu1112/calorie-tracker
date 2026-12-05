import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { BottomSheet } from '../../components/BottomSheet';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { Disclaimer } from '../../components/Disclaimer';
import { useToast } from '../../components/Toast';
import { postedDietErrorText } from '../../api/postedDiets';
import type { PostedDiet, PostedDietItem } from '../../api/postedDiets';
import { useHideKcal } from '../../hooks/useCommunityDish';
import { useStoredPlan } from '../../hooks/useMealPlan';
import {
  useAuthorId,
  useDietsAccess,
  useMyDietRating,
  usePostedDiet,
  usePostedDietFoods,
  usePostedDietItems,
  usePostedDietMutations,
  useViewerGate,
} from '../../hooks/usePostedDiets';
import type { ViewerGate } from '../../hooks/usePostedDiets';
import { useProfile } from '../../hooks/useProfile';
import { useSession } from '../../hooks/useSession';
import { localToday, weekStartMonday } from '../../lib/dates';
import { MEALS, MEAL_LABEL } from '../../lib/foodSearch';
import { OUT_OF_RANGE_REASONS } from '../../api/postedDiets';
import { POSTED_DIET_NO_TARGETS, POSTED_DIET_OUT_OF_RANGE } from '../../lib/postedDietFit';
import { ReportSheet, useReportParam } from '../Community/ReportSheet';
import { RoleBadge } from '../Social/RoleBadge';
import { DIET_TYPE_LABEL } from './DietCard';
import { DietComments } from './DietComments';
import { DietsFlagged } from './DietsFlagged';
import { NOT_CHECKED_TEXT } from './DietsHome';

const DAY_NAMES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;
export const NOT_REVIEWED_TEXT = 'Not reviewed by Physique Coach';
export const HIDDEN_TEXT = 'Hidden pending review.';
export const REPLACES_PLAN_TEXT = "This replaces this week's plan.";

/** The text under a disabled Copy button, or null when copying is allowed. */
export function gateReason(gate: ViewerGate, hideKcal: boolean): string[] | null {
  if (gate.status === 'ok' && !hideKcal) return null;
  if (gate.status === 'loading') return [];
  if (gate.status === 'no-targets' || hideKcal) return [POSTED_DIET_NO_TARGETS];
  const why = OUT_OF_RANGE_REASONS[gate.status];
  return why ? [POSTED_DIET_OUT_OF_RANGE, why] : [POSTED_DIET_OUT_OF_RANGE];
}

export default function DietPage() {
  const access = useDietsAccess();
  if (access === 'flagged') return <DietsFlagged />;
  if (access === 'loading') return <p className="p-4">Loading…</p>;
  if (access === 'error') return <p className="p-4">Couldn't load. Check internet and refresh.</p>;
  return <Diet />;
}

function Diet() {
  const { id = '' } = useParams<{ id: string }>();
  const diet = usePostedDiet(id, true);
  if (diet.isPending) return <p className="p-4">Loading…</p>;
  if (diet.isError)
    return <p className="p-4">Couldn't load this plan. Check internet and refresh.</p>;
  if (!diet.data) {
    return (
      <main className="mx-auto flex max-w-xl flex-col gap-4 px-4 pt-4">
        <Link to="/diets" className="flex min-h-[44px] items-center underline">
          Back to Diets
        </Link>
        <p>This plan is no longer available.</p>
      </main>
    );
  }
  return <DietBody diet={diet.data} />;
}

function Stars({ dietId }: { dietId: string }) {
  const toast = useToast();
  const mine = useMyDietRating(dietId, true);
  const { rate } = usePostedDietMutations();
  const [error, setError] = useState<string | null>(null);
  const current = mine.data ?? 0;
  return (
    <section aria-label="Rate this plan" className="flex flex-col gap-2">
      <h2 className="text-xl">Rate this plan</h2>
      <p className="text-sm">How useful is this plan?</p>
      <div role="group" aria-label="Usefulness stars" className="flex">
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
                { id: dietId, useful: n },
                {
                  onSuccess: () => toast.show('Thanks for rating', 'success'),
                  onError: (err) => setError(postedDietErrorText(err)),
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

function DietBody({ diet }: { diet: PostedDiet }) {
  const toast = useToast();
  const navigate = useNavigate();
  const { session } = useSession();
  const { data: profile } = useProfile(session?.user.id);
  const hideKcal = useHideKcal();
  const items = usePostedDietItems(diet.id, true);
  const rows = useMemo(() => items.data ?? [], [items.data]);
  const foods = usePostedDietFoods(
    rows.map((r) => r.food_id),
    true,
  );
  const { copy, unpublish } = usePostedDietMutations();
  const gate = useViewerGate(diet.day_kcal);
  const mine = diet.is_mine === true;
  const authorId = useAuthorId(diet.author_name, !mine);
  const timezone = profile?.timezone ?? 'UTC';
  const weekStart = weekStartMonday(localToday(timezone));
  const stored = useStoredPlan(session?.user.id ?? '', weekStart, Boolean(session));
  const [day, setDay] = useState(0);
  const report = useReportParam(['diet']);
  const reporting = report.target !== null;
  const setReporting = (on: boolean) =>
    on ? report.open({ dietId: diet.id }) : report.close();
  const [confirming, setConfirming] = useState(false);
  const [copyError, setCopyError] = useState<string | null>(null);

  const foodById = useMemo(
    () => new Map((foods.data ?? []).map((f) => [f.id, f] as const)),
    [foods.data],
  );
  const nutrition = (r: PostedDietItem) => {
    const f = foodById.get(r.food_id);
    if (!f) return null;
    const k = r.grams / 100;
    return {
      kcal: Math.round(f.kcal_100g * k),
      protein_g: Math.round(f.protein_100g * k * 10) / 10,
      fat_g: Math.round(f.fat_100g * k * 10) / 10,
      carbs_g: Math.round(f.carbs_100g * k * 10) / 10,
    };
  };
  const dayRows = rows.filter((r) => r.day_index === day);
  const totals = dayRows.reduce(
    (t, r) => {
      const n = nutrition(r);
      return n
        ? {
            kcal: t.kcal + n.kcal,
            protein_g: t.protein_g + n.protein_g,
            fat_g: t.fat_g + n.fat_g,
            carbs_g: t.carbs_g + n.carbs_g,
          }
        : t;
    },
    { kcal: 0, protein_g: 0, fat_g: 0, carbs_g: 0 },
  );

  const reason = gateReason(gate, hideKcal);
  const hasPlan = Boolean(stored.data);

  function doCopy() {
    setConfirming(false);
    setCopyError(null);
    copy.mutate(
      { id: diet.id, timezone },
      {
        onSuccess: () => {
          toast.show('Copied to your plan', 'success');
          navigate('/plan');
        },
        onError: (err) => setCopyError(postedDietErrorText(err)),
      },
    );
  }

  return (
    <main className="mx-auto flex max-w-xl flex-col gap-4 px-4 pb-8 pt-4 text-text dark:text-text-dark">
      <Link to="/diets" className="flex min-h-[44px] items-center underline">
        Back to Diets
      </Link>
      <h1 className="break-words text-[28px] font-semibold">{diet.title}</h1>
      <div className="flex flex-col gap-1 text-sm">
        <p className="flex flex-wrap items-center gap-2">
          <span>
            Posted by{' '}
            {mine && session ? (
              <Link to={`/u/${session.user.id}`} className="underline">
                {diet.author_name ?? 'you'}
              </Link>
            ) : authorId.data ? (
              <Link to={`/u/${authorId.data}`} className="underline">
                {diet.author_name}
              </Link>
            ) : (
              (diet.author_name ?? 'Unknown')
            )}
          </span>
          <RoleBadge
            role={diet.author_role ?? 'user'}
            verified={diet.author_role_verified ?? false}
          />
        </p>
        <p className="font-semibold">{NOT_REVIEWED_TEXT}</p>
        <p className="text-muted dark:text-muted-dark">{NOT_CHECKED_TEXT}</p>
        <p className="text-muted dark:text-muted-dark">
          {DIET_TYPE_LABEL[diet.diet_type] ?? diet.diet_type} · for {diet.for_sex} ·{' '}
          {diet.avg_rating !== null
            ? `${diet.avg_rating.toFixed(1)} ★ (${diet.rating_count} ratings)`
            : 'Not rated yet'}
        </p>
      </div>
      {diet.description && <p className="whitespace-pre-wrap break-words">{diet.description}</p>}
      {mine && diet.hidden && (
        <p role="status" className="rounded-card border border-warn p-3">
          {HIDDEN_TEXT}
        </p>
      )}

      <div role="tablist" aria-label="Diet days" className="flex gap-0.5">
        {DAY_NAMES.map((name, i) => (
          <button
            key={name}
            type="button"
            role="tab"
            aria-selected={day === i}
            onClick={() => setDay(i)}
            className={`min-h-[44px] flex-1 rounded-card px-0 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ${day === i ? 'bg-primary font-semibold text-[#0B0F14]' : 'bg-surface dark:bg-surface-dark'}`}
          >
            {name}
          </button>
        ))}
      </div>
      {items.isError && (
        <p className="text-sm text-danger">Couldn't load. Check internet and refresh.</p>
      )}
      <Card className="flex flex-col gap-1" role="region" aria-label="Day total">
        <h2 className="text-xl">Day total</h2>
        <p className="tabular-nums">
          {hideKcal
            ? ''
            : `${Math.round(foods.data ? totals.kcal : (diet.day_kcal[day] ?? 0))} kcal · `}
          P {Math.round(totals.protein_g)} g · F {Math.round(totals.fat_g)} g · C{' '}
          {Math.round(totals.carbs_g)} g
        </p>
      </Card>
      {MEALS.map((meal) => {
        const mealRows = dayRows.filter((r) => r.meal === meal);
        if (mealRows.length === 0) return null;
        return (
          <Card
            key={meal}
            role="region"
            aria-label={MEAL_LABEL[meal]}
            className="flex flex-col gap-2"
          >
            <h2 className="text-xl">{MEAL_LABEL[meal]}</h2>
            <ul aria-label={`${MEAL_LABEL[meal]} items`}>
              {mealRows.map((r) => {
                const n = nutrition(r);
                return (
                  <li
                    key={r.id}
                    className="flex items-center justify-between gap-2 border-t border-muted/20 py-1 first:border-t-0"
                  >
                    <span className="min-w-0 break-words">{r.name_snapshot}</span>
                    <span className="whitespace-nowrap text-sm tabular-nums">
                      {Math.round(r.grams)} g{n && !hideKcal ? ` · ${n.kcal} kcal` : ''}
                    </span>
                  </li>
                );
              })}
            </ul>
          </Card>
        );
      })}

      {!diet.hidden && (
        <div className="flex flex-col gap-2">
          <Button
            needsInternet
            disabled={reason !== null}
            loading={copy.isPending}
            onClick={() => (hasPlan ? setConfirming(true) : doCopy())}
          >
            Copy to my plan
          </Button>
          {reason !== null &&
            reason.map((t) => (
              <p key={t} role="status" className="text-sm">
                {t}
              </p>
            ))}
          {copyError && (
            <p role="alert" className="text-sm text-danger">
              {copyError}
            </p>
          )}
          <p className="text-xs text-muted dark:text-muted-dark">
            Copying fills this week's plan. Nothing is logged until you tap Log.
          </p>
        </div>
      )}

      {!mine && !diet.hidden && <Stars dietId={diet.id} />}

      <DietComments dietId={diet.id} canComment={!diet.hidden} />

      {mine && (
        <Button
          variant="secondary"
          needsInternet
          loading={unpublish.isPending}
          onClick={() =>
            unpublish.mutate(diet.id, {
              onSuccess: () => {
                toast.show('Plan unpublished', 'success');
                navigate('/diets');
              },
              onError: (err) => toast.show(postedDietErrorText(err), 'error'),
            })
          }
        >
          Unpublish
        </Button>
      )}
      {!mine && !diet.hidden && (
        <Button variant="secondary" onClick={() => setReporting(true)}>
          Report this plan
        </Button>
      )}
      <ReportSheet
        target={reporting ? { dietId: diet.id } : null}
        onClose={() => setReporting(false)}
      />
      <BottomSheet open={confirming} onClose={() => setConfirming(false)} title="Copy to my plan">
        <div className="flex flex-col gap-3">
          <p>{REPLACES_PLAN_TEXT}</p>
          <Button needsInternet onClick={doCopy}>
            Replace my plan
          </Button>
          <Button variant="secondary" onClick={() => setConfirming(false)}>
            Cancel
          </Button>
        </div>
      </BottomSheet>
      <Disclaimer />
    </main>
  );
}
