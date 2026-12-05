import { supabase } from './client';
import type { Database } from '../types/db';
import type { ReportReason } from './community';
import { KCAL_FLOOR } from '../lib/safety';

export type PostedDiet = Database['public']['Views']['posted_diets_public']['Row'];
export type PostedDietComment = Database['public']['Views']['posted_diet_comments_public']['Row'];
export type PostedDietItem = Database['public']['Tables']['posted_diet_items']['Row'];

export type DietMeal = 'breakfast' | 'lunch' | 'snacks' | 'dinner';
export type DietSex = 'male' | 'female';
export type DietType = 'veg' | 'egg' | 'nonveg' | 'jain';

/** Only ids and grams go to the server: kcal and macros are computed there from foods. */
export interface PublishItem {
  day_index: number;
  meal: DietMeal;
  food_id: string;
  grams: number;
}
export interface PublishInput {
  title: string;
  description?: string;
  for_sex: DietSex;
  diet_type: DietType;
  items: PublishItem[];
}

/** Error codes raised by the posted-diet RPCs (the message of the Postgres error). */
export const POSTED_DIET_ERRORS = [
  'NOT_AUTHENTICATED',
  'BANNED',
  'FLAGGED',
  'ROLE_REQUIRED',
  'PUBLIC_PROFILE_REQUIRED',
  'CONSENT_REQUIRED',
  'RATE_LIMIT',
  'INVALID_INPUT',
  'INVALID_TITLE',
  'INVALID_DESCRIPTION',
  'INVALID_FOOD',
  'INVALID_RATING',
  'INVALID_COMMENT',
  'INVALID_WEEK',
  'MISSING_DAYS',
  'DIET_MISMATCH',
  'BELOW_FLOOR',
  'ABOVE_MAX',
  'BLOCKED_WORD',
  'NOT_FOUND',
  'NOT_OWNER',
  'OWN_DIET',
  'OWN_ITEM',
  'OUT_OF_RANGE',
  'NO_TARGETS',
  'ALREADY_REPORTED',
] as const;
export type PostedDietError = (typeof POSTED_DIET_ERRORS)[number];

/** The known error code in a Postgres error message, or null. */
export function postedDietErrorCode(message: string | null | undefined): PostedDietError | null {
  if (!message) return null;
  return POSTED_DIET_ERRORS.find((c) => message.includes(c)) ?? null;
}

const MESSAGES: Partial<Record<PostedDietError, string>> = {
  FLAGGED: "Posted diets aren't available for your account.",
  BANNED: 'Your account cannot do this.',
  ROLE_REQUIRED: 'Only trainers, dietitians and other professionals can post diets.',
  PUBLIC_PROFILE_REQUIRED: 'Make your profile public to post a diet.',
  CONSENT_REQUIRED: 'Please agree to the latest terms first.',
  RATE_LIMIT: 'Too many posts for now. Try again later.',
  BELOW_FLOOR: "Every day must stay at or above the calorie minimum, so this plan can't be posted.",
  ABOVE_MAX: 'A day has more than 6000 kcal. Check the grams for typos.',
  MISSING_DAYS: 'Add foods for all 7 days.',
  DIET_MISMATCH: "Some foods don't match this diet type.",
  BLOCKED_WORD: 'Please remove blocked words and try again.',
  OUT_OF_RANGE: "This plan is outside your safe range, so you can't use it.",
  NO_TARGETS: 'Set your targets first.',
  NOT_FOUND: 'This plan is no longer available.',
  OWN_DIET: "You can't rate your own plan.",
  OWN_ITEM: "You can't report your own post.",
  INVALID_COMMENT: 'Write between 1 and 500 characters.',
  INVALID_TITLE: 'The title needs 3 to 80 characters.',
  INVALID_DESCRIPTION: 'The description is too long (1000 characters at most).',
  INVALID_FOOD: 'A food in this plan is no longer available. Remake the plan.',
  ALREADY_REPORTED: 'You already reported this.',
};

/** Plain-English message for a Postgres error message from the posted-diet calls. */
export function postedDietMessage(message: string | null | undefined): string {
  const code = postedDietErrorCode(message);
  return (code && MESSAGES[code]) || "Couldn't save. Check internet and try again.";
}

/** Failing day indexes (0-6) from a BELOW_FLOOR / MISSING_DAYS error detail such as "3,5". */
export function parseDayIndexes(detail: string | null | undefined): number[] {
  if (!detail) return [];
  return detail
    .split(',')
    .map((s) => Number(s.trim()))
    .filter((n) => Number.isInteger(n) && n >= 0 && n <= 6);
}

/** Why a plan is outside the viewer's limits (OUT_OF_RANGE detail), in plain English. */
export const OUT_OF_RANGE_REASONS: Record<string, string> = {
  below_floor: 'At least one day is below your safe calorie minimum.',
  over_deficit_cap: 'At least one day cuts too far below what you burn.',
  over_surplus_cap: 'At least one day is too far above what you burn.',
};

/**
 * Full plain-English text for a posted-diet RPC error, using the Postgres error detail where the
 * server sends one (BELOW_FLOOR / ABOVE_MAX / MISSING_DAYS day list, OUT_OF_RANGE reason).
 * `forSex` gives the floor shown for BELOW_FLOOR.
 */
export function postedDietErrorText(
  error: { message?: string | null; details?: string | null } | null | undefined,
  forSex?: DietSex,
): string {
  const code = postedDietErrorCode(error?.message);
  const days = parseDayIndexes(error?.details);
  const list = days.map((d) => d + 1).join(', ');
  if (code === 'BELOW_FLOOR' && days.length > 0 && forSex) {
    return `Day ${list} is below the safe minimum of ${KCAL_FLOOR[forSex]} kcal. Plans below this can't be published.`;
  }
  if (code === 'ABOVE_MAX' && days.length > 0) {
    return `Day ${list} has more than 6000 kcal. Check the grams for typos.`;
  }
  if (code === 'MISSING_DAYS' && days.length > 0) {
    return `Add foods for day ${list}.`;
  }
  if (code === 'OUT_OF_RANGE') {
    const why = OUT_OF_RANGE_REASONS[error?.details?.trim() ?? ''];
    return why ? `${MESSAGES.OUT_OF_RANGE} ${why}` : (MESSAGES.OUT_OF_RANGE ?? '');
  }
  return postedDietMessage(error?.message);
}

// Diets are read ONLY through the filtered views (no author id; flagged users get no rows).
export async function listPostedDiets(opts: { limit?: number } = {}) {
  return supabase
    .from('posted_diets_public')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(opts.limit ?? 50);
}

export const DIETS_PAGE_SIZE = 20;

/**
 * One page (20) of the feed. "all": best rating first, then newest. "following": newest first,
 * limited to authors whose display name is in `authorNames` (the view has no author id).
 */
export async function listPostedDietsPage(opts: {
  page: number;
  dietType: DietType | null;
  authorNames?: readonly string[];
  authorName?: string;
  sort: 'rating' | 'newest';
}) {
  let q = supabase.from('posted_diets_public').select('*');
  if (opts.dietType) q = q.eq('diet_type', opts.dietType);
  if (opts.authorNames) q = q.in('author_name', [...opts.authorNames]);
  if (opts.authorName) q = q.eq('author_name', opts.authorName);
  if (opts.sort === 'rating') q = q.order('avg_rating', { ascending: false, nullsFirst: false });
  q = q.order('created_at', { ascending: false });
  const from = opts.page * DIETS_PAGE_SIZE;
  return q.range(from, from + DIETS_PAGE_SIZE - 1);
}

/** Display names of the public profiles the caller follows (own follow edges, visible profiles). */
export async function listFollowedNames() {
  const edges = await supabase.from('follows').select('followee_id');
  if (edges.error) return { data: null, error: edges.error };
  const ids = ((edges.data ?? []) as { followee_id: string }[]).map((e) => e.followee_id);
  if (ids.length === 0) return { data: [] as string[], error: null };
  const res = await supabase.from('public_profiles').select('display_name').in('user_id', ids);
  const names = ((res.data ?? []) as { display_name: string }[]).map((r) => r.display_name);
  return { data: names, error: res.error };
}

/** The user id of a public profile by its (unique) display name, for the author link. */
export async function findPublicProfileId(displayName: string) {
  return supabase
    .from('public_profiles')
    .select('user_id')
    .eq('display_name', displayName)
    .maybeSingle<{ user_id: string }>();
}

export async function getMyDietRating(dietId: string) {
  return supabase
    .from('posted_diet_ratings')
    .select('useful')
    .eq('diet_id', dietId)
    .maybeSingle<{ useful: number }>();
}

/** Latest logged weight in kg (what the server uses for the viewer gate), or null. */
export async function getLatestWeightKg() {
  return supabase
    .from('weights')
    .select('kg')
    .is('deleted_at', null)
    .order('date', { ascending: false })
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle<{ kg: number }>();
}

export async function getPostedDiet(id: string) {
  return supabase.from('posted_diets_public').select('*').eq('id', id).maybeSingle<PostedDiet>();
}

export async function listPostedDietItems(dietId: string) {
  return supabase
    .from('posted_diet_items')
    .select('*')
    .eq('diet_id', dietId)
    .order('day_index')
    .order('meal');
}

export async function listPostedDietComments(dietId: string) {
  return supabase
    .from('posted_diet_comments_public')
    .select('*')
    .eq('diet_id', dietId)
    .order('created_at', { ascending: false });
}

/** Publishes a diet. Returns the new diet id; the server enforces the calorie floor. */
export async function publishDiet(input: PublishInput) {
  return supabase.rpc('publish_diet', {
    p: input as unknown as Database['public']['Functions']['publish_diet']['Args']['p'],
  });
}

export async function unpublishDiet(id: string) {
  return supabase.rpc('unpublish_diet', { p_id: id });
}

export async function rateDiet(id: string, useful: number) {
  return supabase.rpc('rate_diet', { p_id: id, p_useful: useful });
}

export async function commentDiet(id: string, body: string) {
  return supabase.rpc('comment_diet', { p_id: id, p_body: body });
}

export async function deleteDietComment(id: string) {
  return supabase.rpc('delete_diet_comment', { p_id: id });
}

export async function reportDiet(id: string, reason: ReportReason, note?: string) {
  return supabase.rpc('report_item', { p_diet_id: id, p_reason: reason, p_note: note });
}

export async function reportDietComment(id: string, reason: ReportReason, note?: string) {
  return supabase.rpc('report_item', { p_diet_comment_id: id, p_reason: reason, p_note: note });
}

/** "Copy to my plan" (weekStart = that week's Monday, 'YYYY-MM-DD'). Returns the new plan id. */
export async function copyDietToPlan(id: string, weekStart: string) {
  return supabase.rpc('copy_diet_to_plan', { p_id: id, p_week_start: weekStart });
}
