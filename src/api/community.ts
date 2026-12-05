import { supabase } from './client';
import type { Database } from '../types/db';

export type CommunityDish = Database['public']['Views']['community_dishes_public']['Row'];
export type CommunityComment = Database['public']['Views']['community_comments_public']['Row'];
export type CommunityDishItem = Database['public']['Tables']['community_dish_items']['Row'];
export type PublicProfile = Database['public']['Tables']['public_profiles']['Row'];

export type ReportReason = 'wrong_nutrition' | 'spam' | 'abuse' | 'other';

/** Error codes raised by the community RPCs (the message of the Postgres error). */
export const COMMUNITY_ERRORS = [
  'NOT_AUTHENTICATED',
  'BANNED',
  'CONSENT_REQUIRED',
  'NOT_OWNER',
  'OIL_NOT_ANSWERED',
  'RATE_LIMIT',
  'NO_ITEMS',
  'CUSTOM_FOOD',
  'NO_DISPLAY_NAME',
  'INVALID_NAME',
  'BLOCKED_WORD',
  'INVALID_NUTRITION',
  'ENERGY_CHECK',
  'DUPLICATE',
  'NOT_FOUND',
  'OWN_DISH',
  'OWN_ITEM',
  'INVALID_RATING',
  'INVALID_COMMENT',
  'INVALID_TARGET',
  'INVALID_REASON',
  'INVALID_NOTE',
  'ALREADY_REPORTED',
] as const;
export type CommunityError = (typeof COMMUNITY_ERRORS)[number];

/** The known error code in a Postgres error message, or null. */
export function communityErrorCode(message: string | null | undefined): CommunityError | null {
  if (!message) return null;
  return COMMUNITY_ERRORS.find((c) => message.includes(c)) ?? null;
}

// Dishes are read ONLY through the filtered view (it has no author_id).
export async function listCommunityDishes(opts: { limit?: number } = {}) {
  return supabase
    .from('community_dishes_public')
    .select('*')
    .order('used_count', { ascending: false })
    .limit(opts.limit ?? 50);
}

export async function listCommunityComments(dishId: string) {
  return supabase
    .from('community_comments_public')
    .select('*')
    .eq('dish_id', dishId)
    .order('created_at');
}

export async function listCommunityDishItems(dishId: string) {
  return supabase.from('community_dish_items').select('*').eq('dish_id', dishId).order('grams', {
    ascending: false,
  });
}

/** Shares a recipe; nutrition is computed on the server. Returns the new dish id. */
export async function shareRecipe(recipeId: string, showAuthor: boolean) {
  return supabase.rpc('share_recipe', { p_recipe_id: recipeId, p_show_author: showAuthor });
}

export async function unshareDish(dishId: string) {
  return supabase.rpc('unshare_dish', { p_id: dishId });
}

export async function rateDish(dishId: string, accuracy: number) {
  return supabase.rpc('rate_dish', { p_id: dishId, p_accuracy: accuracy });
}

export async function commentDish(dishId: string, body: string) {
  return supabase.rpc('comment_dish', { p_id: dishId, p_body: body });
}

export async function deleteComment(commentId: string) {
  return supabase.rpc('delete_comment', { p_id: commentId });
}

export async function reportDish(dishId: string, reason: ReportReason, note?: string) {
  return supabase.rpc('report_item', { p_dish_id: dishId, p_reason: reason, p_note: note });
}

export async function reportComment(commentId: string, reason: ReportReason, note?: string) {
  return supabase.rpc('report_item', { p_comment_id: commentId, p_reason: reason, p_note: note });
}

/** "Copy to my recipes". Returns the new recipe id. */
export async function useDish(dishId: string) {
  return supabase.rpc('use_dish', { p_id: dishId });
}

/**
 * The caller's own row. Filtered by user id: since T-67a every public profile is readable, so an
 * unfiltered read returns somebody else's profile (or fails when there are several).
 */
export async function getMyPublicProfile() {
  const { data: auth } = await supabase.auth.getSession();
  return supabase
    .from('public_profiles')
    .select('*')
    .eq('user_id', auth.session?.user.id ?? '')
    .maybeSingle<PublicProfile>();
}

export const COMMENTS_PAGE_SIZE = 20;
export const COMMUNITY_SEARCH_LIMIT = 10;

/** One dish through the filtered view (null when hidden, unshared or missing). */
export async function getCommunityDish(dishId: string) {
  return supabase
    .from('community_dishes_public')
    .select('*')
    .eq('id', dishId)
    .maybeSingle<CommunityDish>();
}

/** Community search: every word must appear in the normalised name; only dishes tagged for the user's diet. */
export async function searchCommunityDishes(
  words: string[],
  dietType: string,
  limit = COMMUNITY_SEARCH_LIMIT,
) {
  let q = supabase.from('community_dishes_public').select('*').contains('diet_tags', [dietType]);
  for (const w of words) q = q.ilike('normalized_name', `%${w}%`);
  return q.order('used_count', { ascending: false }).order('name').limit(limit);
}

/** Newest first, one page of 20. */
export async function listCommentsPage(dishId: string, page: number) {
  const from = page * COMMENTS_PAGE_SIZE;
  return supabase
    .from('community_comments_public')
    .select('*')
    .eq('dish_id', dishId)
    .order('created_at', { ascending: false })
    .range(from, from + COMMENTS_PAGE_SIZE - 1);
}

/** The caller's own rating of a dish (RLS: own rows only). */
export async function getMyRating(dishId: string) {
  return supabase
    .from('community_ratings')
    .select('accuracy')
    .eq('dish_id', dishId)
    .is('deleted_at', null)
    .maybeSingle<{ accuracy: number }>();
}

/** The caller's own shared dishes (the view marks them `is_mine`). */
export async function listMyDishes() {
  return supabase
    .from('community_dishes_public')
    .select('*')
    .eq('is_mine', true)
    .order('created_at', { ascending: false });
}

/** An existing dish with the same normalised name (for the DUPLICATE link); own dish first. */
export async function findDishByNormalizedName(normalized: string) {
  return supabase
    .from('community_dishes_public')
    .select('id, is_mine')
    .eq('normalized_name', normalized)
    .order('is_mine', { ascending: false })
    .limit(1)
    .maybeSingle<{ id: string; is_mine: boolean }>();
}

/** Creates or renames the caller's public display name. */
export async function saveDisplayName(displayName: string) {
  return supabase
    .from('public_profiles')
    .upsert({ display_name: displayName }, { onConflict: 'user_id' })
    .select()
    .single();
}

/** The user_food behind a recipe (after "Copy to my recipes"). */
export async function getRecipeFoodId(recipeId: string) {
  return supabase
    .from('recipes')
    .select('user_food_id')
    .eq('id', recipeId)
    .single<{ user_food_id: string | null }>();
}
