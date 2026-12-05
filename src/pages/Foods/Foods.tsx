import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useSakuga } from '../../anime/AnimeContext';
import { BottomSheet } from '../../components/BottomSheet';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import type { Recipe } from '../../api/recipes';
import { useToast } from '../../components/Toast';
import { useProfile } from '../../hooks/useProfile';
import { useSession } from '../../hooks/useSession';
import { useTarget } from '../../hooks/useTarget';
import { useUserFoodMutations, useUserFoods } from '../../hooks/useUserFoods';
import { localToday } from '../../lib/dates';
import { parseEnumParam, withParam } from '../../lib/urlParams';
import type { SakugaTabsElement } from '../../vendor/sakuga-vfx/sakuga.d.ts';
import { CustomFoodForm } from './CustomFoodForm';
import { RecipeEditor } from './RecipeEditor';
import { RecipesList } from './RecipesList';
import { TemplateEditor } from './TemplateEditor';
import { TemplatesList } from './TemplatesList';

type FoodsTab = 'foods' | 'recipes';
const TABS: readonly FoodsTab[] = ['foods', 'recipes'];
const TAB_LABEL: Record<FoodsTab, string> = { foods: 'My foods', recipes: 'My recipes' };

// Anime mode: <sakuga-tabs> draws the tabs; the plain tablist stays when it is off.
function AnimeTabs({ tab, onChange }: { tab: FoodsTab; onChange: (t: FoodsTab) => void }) {
  const ref = useRef<SakugaTabsElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const onPick = (e: Event) => {
      const value = (e as CustomEvent<{ value: string }>).detail.value;
      const next = TABS.find((t) => t === value);
      if (next) onChange(next);
    };
    el.addEventListener('change', onPick);
    return () => el.removeEventListener('change', onPick);
  }, [onChange]);
  return (
    <sakuga-tabs ref={ref} label="Foods sections" selected={TABS.indexOf(tab)}>
      {TABS.map((t) => (
        <option key={t} value={t}>
          {TAB_LABEL[t]}
        </option>
      ))}
    </sakuga-tabs>
  );
}

export default function Foods() {
  const { session } = useSession();
  const userId = session?.user.id ?? '';
  const { data: profile } = useProfile(session?.user.id);
  if (!profile) return null;
  return (
    <FoodsBody
      userId={userId}
      timezone={profile.timezone}
      dietType={profile.diet_type}
      flagged={profile.safety_flags.length > 0}
    />
  );
}

function FoodsBody({
  userId,
  timezone,
  dietType,
  flagged,
}: {
  userId: string;
  timezone: string;
  dietType: string;
  flagged: boolean;
}) {
  const toast = useToast();
  const target = useTarget(localToday(timezone));
  const hideKcal = flagged || target.data === undefined || target.data?.hidden === true;
  const foods = useUserFoods();
  const { remove } = useUserFoodMutations();
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<{ id: string; name: string } | null>(null);
  const [params, setParams] = useSearchParams();
  const tab = parseEnumParam(params.get('tab'), TABS, 'foods');
  const setTab = (t: FoodsTab): void =>
    setParams((p) => withParam(p, 'tab', t, 'foods'));
  const anime = useSakuga();
  // undefined = recipe list; null = new recipe; a recipe = editing it.
  const [recipe, setRecipe] = useState<Recipe | null | undefined>(undefined);

  if (recipe !== undefined) {
    return (
      <main className="mx-auto flex max-w-xl flex-col gap-4 px-4 pt-4">
        <RecipeEditor
          key={recipe?.id ?? 'new'}
          recipe={recipe}
          dietType={dietType}
          userId={userId}
          hideKcal={hideKcal}
          onClose={() => setRecipe(undefined)}
        />
      </main>
    );
  }

  return (
    <main className="mx-auto flex max-w-xl flex-col gap-4 px-4 pt-4">
      <h1 className="text-xl">Foods</h1>
      <Link to="/plan" className="flex min-h-[44px] items-center underline">
        Suggested meal plan
      </Link>

      {anime ? (
        <AnimeTabs tab={tab} onChange={setTab} />
      ) : (
        <div role="tablist" aria-label="Foods sections" className="flex gap-1">
          {TABS.map((t) => (
            <button
              key={t}
              type="button"
              role="tab"
              aria-selected={tab === t}
              onClick={() => setTab(t)}
              className={`min-h-[44px] flex-1 rounded-card px-1 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ${tab === t ? 'bg-primary font-semibold text-[#0B0F14]' : 'bg-surface dark:bg-surface-dark'}`}
            >
              {TAB_LABEL[t]}
            </button>
          ))}
        </div>
      )}

      {tab === 'recipes' && (
        <RecipesList
          hideKcal={hideKcal}
          onOpen={(r) => setRecipe(r)}
          onNew={() => setRecipe(null)}
        />
      )}

      {tab === 'foods' && <TemplatesList onOpen={(id, name) => setEditing({ id, name })} />}

      {tab === 'foods' && (
        <Card aria-label="My foods" role="region" className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <h2 className="text-xl">My foods</h2>
            <Button variant="secondary" onClick={() => setCreating(true)}>
              Add custom food
            </Button>
          </div>
          {foods.isError && (
            <p className="text-danger">Couldn't load. Check internet and refresh.</p>
          )}
          {foods.data && foods.data.length === 0 && (
            <p className="text-sm text-muted dark:text-muted-dark">
              Foods you add yourself show up here and in search.
            </p>
          )}
          <ul aria-label="My food list">
            {(foods.data ?? []).map((f) => (
              <li
                key={f.id}
                className="flex items-center justify-between gap-2 border-t border-muted/20 py-1 first:border-t-0"
              >
                <span className="min-w-0 truncate">{f.name}</span>
                <span className="flex items-center gap-1">
                  {!hideKcal && (
                    <span className="whitespace-nowrap text-sm tabular-nums text-muted dark:text-muted-dark">
                      {Math.round(f.kcal_100g)} kcal/100 g
                    </span>
                  )}
                  <Button
                    variant="ghost"
                    aria-label={`Delete ${f.name}`}
                    onClick={() =>
                      remove.mutate(f.id, {
                        onError: () =>
                          toast.show("Couldn't delete. Check internet and try again.", 'error'),
                      })
                    }
                  >
                    ✕
                  </Button>
                </span>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <BottomSheet open={creating} onClose={() => setCreating(false)} title="Add custom food">
        <CustomFoodForm onDone={() => setCreating(false)} />
      </BottomSheet>

      <TemplateEditor
        templateId={editing?.id ?? null}
        name={editing?.name ?? ''}
        dietType={dietType}
        userId={userId}
        hideKcal={hideKcal}
        onClose={() => setEditing(null)}
      />
    </main>
  );
}
