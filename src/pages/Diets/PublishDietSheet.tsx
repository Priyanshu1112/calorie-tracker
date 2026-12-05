import { useState } from 'react';
import { useDraft } from '../../hooks/useDraft';
import { useUrlDialog } from '../../hooks/useUrlDialog';
import { Link, useNavigate } from 'react-router-dom';
import { BottomSheet } from '../../components/BottomSheet';
import { Button } from '../../components/Button';
import { Input } from '../../components/Input';
import { Select } from '../../components/Select';
import { useToast } from '../../components/Toast';
import { postedDietErrorCode, postedDietErrorText } from '../../api/postedDiets';
import type { DietMeal, DietSex, DietType, PublishItem } from '../../api/postedDiets';
import type { MealPlanItem } from '../../api/mealPlans';
import { useDietsAccess, usePostedDietMutations } from '../../hooks/usePostedDiets';
import { useProfile } from '../../hooks/useProfile';
import { useSession } from '../../hooks/useSession';
import { useOwnSocialProfile } from '../../hooks/useSocial';
import { DIET_TYPE_LABEL } from './DietCard';

export const OWN_FOODS_TEXT = 'Replace your own foods to publish.';
const TYPES: DietType[] = ['veg', 'egg', 'nonveg', 'jain'];
const MEAL_SET: readonly string[] = ['breakfast', 'lunch', 'snacks', 'dinner'];

/** Only foods from the public list can be published; own foods and recipes cannot. */
export function publishItems(rows: readonly MealPlanItem[]): {
  items: PublishItem[];
  hasOwnFoods: boolean;
} {
  const items: PublishItem[] = [];
  let hasOwnFoods = false;
  for (const r of rows) {
    if (r.food_id === null || !MEAL_SET.includes(r.meal)) {
      hasOwnFoods = true;
      continue;
    }
    items.push({
      day_index: r.day_index,
      meal: r.meal as DietMeal,
      food_id: r.food_id,
      grams: r.grams,
    });
  }
  return { items, hasOwnFoods };
}

export function PublishDietSheet({
  open,
  onClose,
  rows,
  defaultDiet,
  defaultSex,
}: {
  open: boolean;
  onClose: () => void;
  rows: readonly MealPlanItem[];
  defaultDiet: DietType;
  defaultSex: DietSex;
}) {
  const toast = useToast();
  const navigate = useNavigate();
  const { publish } = usePostedDietMutations();
  // Draft (title, description, choices) survives a reload; cleared on publish or cancel.
  const [draft, setDraft, clearDraft] = useDraft('publish-diet', {
    title: '',
    description: '',
    sex: defaultSex,
    dietType: defaultDiet,
  });
  const { title, description } = draft;
  const sex: DietSex = draft.sex === 'female' || draft.sex === 'male' ? draft.sex : defaultSex;
  const dietType: DietType = TYPES.find((d) => d === draft.dietType) ?? defaultDiet;
  const setTitle = (v: string) => setDraft((d) => ({ ...d, title: v }));
  const setDescription = (v: string) => setDraft((d) => ({ ...d, description: v }));
  const setSex = (v: DietSex) => setDraft((d) => ({ ...d, sex: v }));
  const setDietType = (v: DietType) => setDraft((d) => ({ ...d, dietType: v }));
  const cancel = () => {
    clearDraft();
    onClose();
  };
  const [error, setError] = useState<{ text: string; code: string | null } | null>(null);
  const { items, hasOwnFoods } = publishItems(rows);
  const valid = title.trim().length >= 3 && title.trim().length <= 80 && !hasOwnFoods;

  return (
    <BottomSheet open={open} onClose={cancel} title="Publish this plan">
      <form
        className="flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          if (!valid) return;
          setError(null);
          publish.mutate(
            {
              title: title.trim(),
              description: description.trim() === '' ? undefined : description.trim(),
              for_sex: sex,
              diet_type: dietType,
              items,
            },
            {
              onSuccess: (id) => {
                toast.show('Plan published', 'success');
                clearDraft();
                // Replace the open-sheet history entry: going back (onClose) would race this push.
                void navigate(`/diets/${id}`, { replace: true });
              },
              onError: (err) =>
                setError({
                  text: postedDietErrorText(err, sex),
                  code: postedDietErrorCode(err.message),
                }),
            },
          );
        }}
      >
        <p className="text-sm text-muted dark:text-muted-dark">
          Other people can view, rate, comment on and copy this plan. It shows your name and role.
          Calories and macros are worked out from the foods, not typed in.
        </p>
        <Input
          label="Title"
          value={title}
          maxLength={80}
          onChange={(e) => setTitle(e.target.value)}
        />
        <div className="flex flex-col gap-1">
          <label htmlFor="publish-description" className="text-sm">
            Description (optional)
          </label>
          <textarea
            id="publish-description"
            value={description}
            maxLength={1000}
            rows={3}
            onChange={(e) => setDescription(e.target.value)}
            className="rounded-card border border-muted/40 bg-surface p-3 text-base text-text focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary dark:bg-surface-dark dark:text-text-dark"
          />
        </div>
        <Select
          label="For"
          value={sex}
          onChange={(e) => setSex(e.target.value === 'female' ? 'female' : 'male')}
          options={[
            { value: 'male', label: 'Men' },
            { value: 'female', label: 'Women' },
          ]}
        />
        <Select
          label="Diet type"
          value={dietType}
          onChange={(e) => setDietType(TYPES.find((t) => t === e.target.value) ?? defaultDiet)}
          options={TYPES.map((t) => ({ value: t, label: DIET_TYPE_LABEL[t] ?? t }))}
        />
        {hasOwnFoods && (
          <p role="status" className="text-sm">
            {OWN_FOODS_TEXT}
          </p>
        )}
        {error && (
          <p role="alert" className="text-sm text-danger">
            {error.text}{' '}
            {error.code === 'PUBLIC_PROFILE_REQUIRED' && (
              <Link to="/settings/profile" className="underline">
                Open profile settings
              </Link>
            )}
          </p>
        )}
        <Button type="submit" needsInternet disabled={!valid} loading={publish.isPending}>
          Publish
        </Button>
      </form>
    </BottomSheet>
  );
}

/**
 * "Publish this plan" on /plan: only for a self-declared trainer, dietitian or other professional
 * with a public profile, and never for a safety-flagged user.
 */
export function PublishThisPlan({
  rows,
  defaultDiet,
}: {
  rows: readonly MealPlanItem[];
  defaultDiet: DietType;
}) {
  const { session } = useSession();
  const access = useDietsAccess();
  const { data: profile } = useProfile(session?.user.id);
  const own = useOwnSocialProfile(session?.user.id);
  // ?sheet=publish keeps the sheet open across a reload; Back closes it.
  const url = useUrlDialog();
  const open = url.params.get('sheet') === 'publish';
  const setOpen = (on: boolean) => (on ? url.open({ sheet: 'publish' }) : url.close(['sheet']));
  const p = own.data;
  if (access !== 'ok' || !profile || !p || p.role === 'user' || p.mode !== 'public') return null;
  return (
    <>
      <Button variant="secondary" onClick={() => setOpen(true)}>
        Publish this plan
      </Button>
      <PublishDietSheet
        open={open}
        onClose={() => setOpen(false)}
        rows={rows}
        defaultDiet={defaultDiet}
        defaultSex={profile.sex === 'female' ? 'female' : 'male'}
      />
    </>
  );
}
