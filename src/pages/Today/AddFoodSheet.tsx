import { useEffect, useRef, useState } from 'react';
import { getRecipeFoodId, listCommunityDishItems } from '../../api/community';
import type { CommunityDish, CommunityDishItem } from '../../api/community';
import { getUserFoodsByIds } from '../../api/foods';
import type { UserFood } from '../../api/foods';
import type { OffProduct } from '../../api/offProducts';
import { BottomSheet } from '../../components/BottomSheet';
import { Button } from '../../components/Button';
import { Input } from '../../components/Input';
import { useAllTemplateItems, useTemplates } from '../../hooks/useTemplates';
import { useFavouriteFoods, useFavourites } from '../../hooks/useFavourites';
import { useUrlDialog } from '../../hooks/useUrlDialog';
import { parseEnumParam } from '../../lib/urlParams';
import { useFoodSearch, useDebounced, SEARCH_DEBOUNCE_MS } from '../../hooks/useFoodSearch';
import { useRecentFoods } from '../../hooks/useRecentFoods';
import { useCommunityMutations, useCommunitySearch } from '../../hooks/useCommunityDish';
import { useToast } from '../../components/Toast';
import { candidateFromCommunityDish, communityMessage } from '../../lib/community';
import { communityErrorCode } from '../../api/community';
import { candidateFromUserFood } from '../../lib/fastLog';
import { CommunityResults } from './CommunityResults';
import { MEAL_LABEL } from '../../lib/foodSearch';
import type { FoodCandidate, Meal } from '../../lib/foodSearch';
import { FoodQtyForm } from './FoodQtyForm';
import type { QtyChoice } from './FoodQtyForm';
import { ScanSheet } from './ScanSheet';

const SEARCH_ID = 'add-food-search';

const TABS = ['search', 'recent', 'favourites', 'templates'] as const;
type Tab = (typeof TABS)[number];
const TAB_LABEL: Record<Tab, string> = {
  search: 'Search',
  recent: 'Recent',
  favourites: 'Favourites',
  templates: 'Templates',
};

export function AddFoodSheet({
  meal,
  dietType,
  userId,
  hideKcal = false,
  onClose,
  onAdd,
  onAddOff,
  onApplyTemplate,
}: {
  meal: Meal | null;
  dietType: string;
  userId: string;
  hideKcal?: boolean;
  onClose: () => void;
  onAdd: (meal: Meal, food: FoodCandidate, choice: QtyChoice) => void;
  /** A scanned Open Food Facts product was chosen. */
  onAddOff: (meal: Meal, product: OffProduct, choice: QtyChoice) => void;
  /** Applies a template to this meal (one batch insert). */
  onApplyTemplate: (meal: Meal, templateId: string) => void;
}) {
  // ?scan=1 keeps the scanner open across a reload (frames still never leave the device).
  const url = useUrlDialog();
  const scanning = url.params.get('scan') === '1';
  const setScanning = (on: boolean) => url.set({ scan: on ? '1' : null });
  // Leaving the sheet always ends scanning (the camera is stopped by ScanSheet's cleanup).
  const close = () => {
    onClose();
  };
  return (
    <BottomSheet
      open={meal !== null}
      onClose={close}
      title={meal ? (scanning ? 'Scan barcode' : `Add to ${MEAL_LABEL[meal]}`) : 'Add food'}
    >
      {meal && scanning && (
        <ScanSheet
          hideKcal={hideKcal}
          onBack={() => setScanning(false)}
          onAddProduct={(product, choice) => {
            onAddOff(meal, product, choice);
            close();
          }}
          onDone={close}
        />
      )}
      {meal && !scanning && (
        <FoodPicker
          onScan={() => setScanning(true)}
          dietType={dietType}
          userId={userId}
          hideKcal={hideKcal}
          community
          onPick={(food, choice) => {
            onAdd(meal, food, choice);
            close();
          }}
          onApplyTemplate={(templateId) => {
            onApplyTemplate(meal, templateId);
            close();
          }}
        />
      )}
    </BottomSheet>
  );
}

function Star({ on, onToggle }: { on: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      aria-label="Favourite"
      aria-pressed={on}
      onClick={onToggle}
      className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-card text-xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ${on ? 'text-primary' : 'text-muted dark:text-muted-dark'}`}
    >
      {on ? '★' : '☆'}
    </button>
  );
}

function Badge({ children }: { children: string }) {
  return (
    <span className="ml-2 rounded-full bg-surface px-2 py-0.5 text-xs text-muted dark:bg-surface-dark dark:text-muted-dark">
      {children}
    </span>
  );
}

function FoodRow({
  food,
  hideKcal,
  starred,
  onStar,
  onPick,
}: {
  food: FoodCandidate;
  hideKcal: boolean;
  starred: boolean;
  onStar: () => void;
  onPick: () => void;
}) {
  return (
    <li className="flex items-center">
      <button
        type="button"
        onClick={onPick}
        className="flex min-h-[44px] min-w-0 flex-1 items-center justify-between gap-2 rounded-card px-3 py-2 text-left hover:bg-surface focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary dark:hover:bg-surface-dark"
      >
        <span className="flex min-w-0 flex-col">
          <span>
            {food.name}
            {food.verified && (food.sourceType ?? 'curated') === 'curated' && (
              <span aria-label="Verified" title="Verified" className="ml-1 text-primary">
                ✓
              </span>
            )}
            {food.sourceType === 'usda' && <Badge>USDA</Badge>}
            {food.recipe === true && <Badge>Recipe</Badge>}
            {food.estimated && <Badge>Estimated</Badge>}
          </span>
          {food.name_hi && (
            <span className="text-sm text-muted dark:text-muted-dark">{food.name_hi}</span>
          )}
        </span>
        {!hideKcal && (
          <span className="whitespace-nowrap text-sm tabular-nums text-muted dark:text-muted-dark">
            {Math.round(food.per100.kcal)} kcal/100 g
          </span>
        )}
      </button>
      <Star on={starred} onToggle={onStar} />
    </li>
  );
}

/** Search, Recent, Favourites (and optionally Templates) with the quantity form. */
export function FoodPicker({
  dietType,
  userId,
  hideKcal = false,
  submitLabel,
  initialQuery = '',
  preferredUnit,
  community = false,
  onPick,
  onApplyTemplate,
  onScan,
}: {
  dietType: string;
  userId: string;
  hideKcal?: boolean;
  submitLabel?: string;
  /** Search box starts with this text (recipe builder: "oil"). */
  initialQuery?: string;
  /** Unit selected first when the food offers it (recipe builder: "tbsp" for oil). */
  preferredUnit?: string;
  /** Adds the "Community" section below the search results (Add food only). */
  community?: boolean;
  onPick: (food: FoodCandidate, choice: QtyChoice) => void;
  onApplyTemplate?: (templateId: string) => void;
  /** Shows a "Scan barcode" button on the Search tab. */
  onScan?: () => void;
}) {
  // Tab (?ftab=) and search text (?q=, not personal) are kept in the URL so a reload restores them.
  const url = useUrlDialog();
  const tab = parseEnumParam(url.params.get('ftab'), TABS, 'search');
  const setTab = (t: Tab) => url.set({ ftab: t === 'search' ? null : t });
  const [text, setTextState] = useState(() => url.params.get('q') ?? initialQuery);
  const setText = (q: string) => {
    setTextState(q);
    url.set({ q });
  };
  const [picked, setPicked] = useState<{
    food: FoodCandidate;
    initial?: { qty: number; unit: string };
    community?: CommunityDish;
  } | null>(null);
  const toast = useToast();
  const { copy } = useCommunityMutations();
  const copying = useRef(false);
  const { results, searching, isError, hasQuery } = useFoodSearch(text, dietType);
  const debounced = useDebounced(text, SEARCH_DEBOUNCE_MS);
  const communityDishes = useCommunitySearch(debounced, dietType, community && tab === 'search');
  const fav = useFavourites(userId);
  const recent = useRecentFoods(tab === 'recent');
  const favFoods = useFavouriteFoods(fav.keys, tab === 'favourites');
  const templates = useTemplates();
  const templateItems = useAllTemplateItems();

  // BottomSheet moves focus to its panel after mount, so focus the search box one frame later.
  useEffect(() => {
    const id = window.requestAnimationFrame(() => document.getElementById(SEARCH_ID)?.focus());
    return () => window.cancelAnimationFrame(id);
  }, []);

  // A community dish: quantity first; on Add it is copied to my recipes (use_dish) and the created
  // user food is what gets logged, so later changes never alter old logs.
  const pickCommunity = async (dish: CommunityDish) => {
    const items = await listCommunityDishItems(dish.id);
    if (items.error) {
      toast.show("Couldn't open this dish. Check internet and try again.", 'error');
      return;
    }
    setPicked({
      food: candidateFromCommunityDish(
        dish,
        (items.data as CommunityDishItem[]).map((i) => i.grams),
      ),
      community: dish,
    });
  };
  const logCommunity = async (dish: CommunityDish, choice: QtyChoice) => {
    if (copying.current) return;
    copying.current = true;
    try {
      const recipeId = await copy.mutateAsync(dish.id);
      const recipe = await getRecipeFoodId(recipeId);
      if (recipe.error || recipe.data.user_food_id === null) throw new Error('NOT_FOUND');
      const foods = await getUserFoodsByIds([recipe.data.user_food_id]);
      const row = (foods.data ?? [])[0] as UserFood | undefined;
      if (foods.error || !row) throw new Error('NOT_FOUND');
      onPick(candidateFromUserFood(row), choice);
    } catch (err) {
      toast.show(
        communityMessage(communityErrorCode(err instanceof Error ? err.message : null)),
        'error',
      );
    } finally {
      copying.current = false;
    }
  };

  if (picked) {
    return (
      <FoodQtyForm
        food={picked.food}
        initial={picked.initial}
        preferredUnit={preferredUnit}
        hideKcal={hideKcal}
        submitLabel={submitLabel}
        onBack={() => setPicked(null)}
        onSubmit={(choice) =>
          picked.community
            ? void logCommunity(picked.community, choice)
            : onPick(picked.food, choice)
        }
      />
    );
  }

  const tabs: Tab[] = onApplyTemplate
    ? ['search', 'recent', 'favourites', 'templates']
    : ['search', 'recent', 'favourites'];

  return (
    <div className="flex flex-col gap-3">
      <div role="tablist" aria-label="Food sources" className="flex gap-1">
        {tabs.map((t) => (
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

      {tab === 'search' && (
        <>
          <Input
            label="Search food"
            type="search"
            id={SEARCH_ID}
            autoComplete="off"
            placeholder="Dal, roti, paneer…"
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
          {onScan && (
            <Button variant="secondary" needsInternet data-testid="scan-barcode" onClick={onScan}>
              Scan barcode
            </Button>
          )}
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
              <FoodRow
                key={`${f.kind}-${f.id}`}
                food={f}
                hideKcal={hideKcal}
                starred={fav.isFavourite(f)}
                onStar={() => fav.toggle(f)}
                onPick={() => setPicked({ food: f })}
              />
            ))}
          </ul>
          {community && hasQuery && (
            <CommunityResults
              dishes={communityDishes.data ?? []}
              hideKcal={hideKcal}
              disabled={false}
              onPick={(d) => void pickCommunity(d)}
            />
          )}
        </>
      )}

      {tab === 'recent' && (
        <>
          {recent.isError && (
            <p className="text-sm text-danger">Couldn't load. Check internet and try again.</p>
          )}
          {recent.data && recent.data.length === 0 && (
            <p className="text-sm text-muted dark:text-muted-dark">
              Foods you log will show up here.
            </p>
          )}
          <ul aria-label="Recent foods" className="flex flex-col gap-1">
            {(recent.data ?? []).map((r) => (
              <FoodRow
                key={`${r.food.kind}-${r.food.id}`}
                food={r.food}
                hideKcal={hideKcal}
                starred={fav.isFavourite(r.food)}
                onStar={() => fav.toggle(r.food)}
                onPick={() => setPicked({ food: r.food, initial: { qty: r.qty, unit: r.unit } })}
              />
            ))}
          </ul>
        </>
      )}

      {tab === 'favourites' && (
        <>
          {favFoods.isError && (
            <p className="text-sm text-danger">Couldn't load. Check internet and try again.</p>
          )}
          {fav.keys.length === 0 && (
            <p className="text-sm text-muted dark:text-muted-dark">
              Tap the star on a food to keep it here.
            </p>
          )}
          <ul aria-label="Favourite foods" className="flex flex-col gap-1">
            {(favFoods.data ?? []).map((f) => (
              <FoodRow
                key={`${f.kind}-${f.id}`}
                food={f}
                hideKcal={hideKcal}
                starred={fav.isFavourite(f)}
                onStar={() => fav.toggle(f)}
                onPick={() => setPicked({ food: f })}
              />
            ))}
          </ul>
        </>
      )}

      {tab === 'templates' && onApplyTemplate && (
        <>
          {templates.isError && (
            <p className="text-sm text-danger">Couldn't load. Check internet and try again.</p>
          )}
          {templates.data && templates.data.length === 0 && (
            <p className="text-sm text-muted dark:text-muted-dark">
              No templates yet. Use ⋯ on a meal to save one.
            </p>
          )}
          <ul aria-label="Templates" className="flex flex-col gap-1">
            {(templates.data ?? []).map((t) => {
              const count = (templateItems.data ?? []).filter((i) => i.template_id === t.id).length;
              return (
                <li key={t.id}>
                  <button
                    type="button"
                    onClick={() => onApplyTemplate(t.id)}
                    className="flex min-h-[44px] w-full items-center justify-between gap-2 rounded-card px-3 py-2 text-left hover:bg-surface focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary dark:hover:bg-surface-dark"
                  >
                    <span>{t.name}</span>
                    <span className="text-sm text-muted dark:text-muted-dark">
                      {count} {count === 1 ? 'item' : 'items'}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </div>
  );
}
