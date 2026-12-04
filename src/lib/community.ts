// Pure helpers for community dishes (T-66b): labels, accuracy text, serving maths, error messages.
import type { CommunityError } from '../api/community';
import type { FoodCandidate } from './foodSearch';

/** Minimal dish shape the helpers need (a row of `community_dishes_public`). */
export interface DishLike {
  show_author: boolean;
  author_label: string | null;
  used_count: number;
  rating_count: number;
  avg_accuracy: number | null;
  servings: number | null;
  cooked_weight_g: number | null;
  kcal_100g: number;
  protein_100g: number;
  fat_100g: number;
  carbs_100g: number;
}

export const ESTIMATED_LABEL = 'Estimated from ingredients';
export const MIN_RATINGS_SHOWN = 3;
export const DISPLAY_NAME_MIN = 3;
export const DISPLAY_NAME_MAX = 30;
export const COMMENT_MAX = 500;
export const REPORT_NOTE_MAX = 300;

/** "Community · by Asha · used by 3" or "Community · anonymous · used by 0". Never a tick. */
export function communityLabel(d: Pick<DishLike, 'show_author' | 'author_label' | 'used_count'>) {
  const who = d.show_author && d.author_label ? `by ${d.author_label}` : 'anonymous';
  return `Community · ${who} · used by ${d.used_count}`;
}

/** "Accuracy 4.2/5 · 12 ratings"; fewer than 3 ratings: "Not enough ratings yet". */
export function accuracyText(d: Pick<DishLike, 'rating_count' | 'avg_accuracy'>): string {
  if (d.rating_count < MIN_RATINGS_SHOWN || d.avg_accuracy === null)
    return 'Not enough ratings yet';
  return `Accuracy ${(Math.round(d.avg_accuracy * 10) / 10).toFixed(1)}/5 · ${d.rating_count} ratings`;
}

/** Weight of the finished dish: cooked weight if known, else the sum of the ingredient grams. */
export function dishFinalGrams(d: Pick<DishLike, 'cooked_weight_g'>, itemGrams: readonly number[]) {
  return d.cooked_weight_g ?? itemGrams.reduce((a, b) => a + b, 0);
}

/** Grams in one serving (same rule as the server's use_dish: final weight / servings). */
export function servingGrams(
  d: Pick<DishLike, 'cooked_weight_g' | 'servings'>,
  itemGrams: readonly number[],
): number {
  const servings = d.servings !== null && d.servings > 0 ? d.servings : 1;
  return dishFinalGrams(d, itemGrams) / servings;
}

export interface DishNutrition {
  kcal: number;
  protein_g: number;
  fat_g: number;
  carbs_g: number;
}

/** Nutrition of `grams` of the dish from its per-100 g values (kcal integer, others 1 decimal). */
export function dishNutritionFor(
  d: Pick<DishLike, 'kcal_100g' | 'protein_100g' | 'fat_100g' | 'carbs_100g'>,
  grams: number,
): DishNutrition {
  const f = grams / 100;
  const r1 = (n: number): number => Math.round(n * 10) / 10;
  return {
    kcal: Math.round(d.kcal_100g * f),
    protein_g: r1(d.protein_100g * f),
    fat_g: r1(d.fat_100g * f),
    carbs_g: r1(d.carbs_100g * f),
  };
}

export type MessageContext = 'share' | 'comment' | 'name' | 'general';

const SHARE: Partial<Record<CommunityError, string>> = {
  CUSTOM_FOOD: 'Replace your own custom foods with foods from the list to share this recipe.',
  DUPLICATE: 'This dish is already shared.',
  RATE_LIMIT: 'You can share 5 recipes a day.',
  BLOCKED_WORD: 'Please change the name.',
  BANNED: 'Posting is turned off for your account.',
  ENERGY_CHECK: 'The numbers for this recipe look wrong. Check the ingredient amounts.',
  CONSENT_REQUIRED: 'Please agree to the updated terms first (reopen the app).',
  NO_DISPLAY_NAME: 'Choose a display name first.',
  OIL_NOT_ANSWERED: 'Open the recipe and answer the oil question first.',
  NO_ITEMS: 'Add at least one ingredient first.',
  NOT_OWNER: 'This recipe is not yours to share.',
};

/** Plain-language message for a community RPC error code (null = unknown error). */
export function communityMessage(
  code: CommunityError | null,
  context: MessageContext = 'general',
): string {
  const generic = "Couldn't save. Check internet and try again.";
  if (code === null) return generic;
  if (code === 'BANNED') return SHARE.BANNED ?? generic;
  if (context === 'share') return SHARE[code] ?? generic;
  if (context === 'name') {
    if (code === 'BLOCKED_WORD') return 'Please change the name.';
    return generic;
  }
  switch (code) {
    case 'BLOCKED_WORD':
      return 'Please change the wording.';
    case 'RATE_LIMIT':
      return 'Please wait a little before posting again.';
    case 'ALREADY_REPORTED':
      return 'You already reported this.';
    case 'OWN_DISH':
      return "You can't rate your own dish.";
    case 'OWN_ITEM':
      return "You can't report your own post.";
    case 'NOT_FOUND':
      return 'This dish is no longer available.';
    case 'INVALID_COMMENT':
      return 'Write between 1 and 500 characters.';
    case 'CONSENT_REQUIRED':
      return SHARE.CONSENT_REQUIRED ?? generic;
    default:
      return generic;
  }
}

/** Display name is valid when 3 to 30 characters after trimming. */
export function validDisplayName(name: string): boolean {
  const n = name.trim().length;
  return n >= DISPLAY_NAME_MIN && n <= DISPLAY_NAME_MAX;
}

/**
 * A community dish as a food the quantity form can use (before "Copy to my recipes" creates the
 * user food). Never verified: community dishes are estimated from ingredients.
 */
export function candidateFromCommunityDish(
  d: DishLike & { id: string; name: string },
  itemGrams: readonly number[],
): FoodCandidate {
  const serving = servingGrams(d, itemGrams);
  return {
    kind: 'user',
    id: d.id,
    name: d.name,
    name_hi: null,
    per100: {
      kcal: d.kcal_100g,
      protein_g: d.protein_100g,
      fat_g: d.fat_100g,
      carbs_g: d.carbs_100g,
    },
    portions: serving > 0 ? [{ unit: 'serving', grams: serving }] : [],
    verified: false,
    estimated: true,
    recipe: true,
  };
}
