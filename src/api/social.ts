import { supabase } from './client';
import type { Database } from '../types/db';

interface RpcResult<T> {
  data: T | null;
  error: { message: string } | null;
}

export type SocialProfile = Database['public']['Tables']['public_profiles']['Row'];
export type SearchResult = Database['public']['Functions']['search_profiles']['Returns'][number];
export type ProfileDish = Database['public']['Functions']['profile_dishes']['Returns'][number];

export const ROLES = ['user', 'trainer', 'gym_owner', 'dietitian', 'physiotherapist'] as const;
export type Role = (typeof ROLES)[number];

const ROLE_LABELS: Record<Role, string> = {
  user: 'User',
  trainer: 'Trainer',
  gym_owner: 'Gym owner',
  dietitian: 'Dietitian',
  physiotherapist: 'Physiotherapist',
};

export const BIO_MAX = 160;
export const SEARCH_MIN_CHARS = 2;
export const PUBLIC_MODE_TEXT =
  'If you make your profile public: your display name, role, short bio and follower count are visible to other users and you appear in search. You can switch back to anonymous at any time.';
export const ANONYMOUS_NOTE =
  'Anonymous mode hides your profile. Recipes you shared with your name still show your name.';

export function isRole(value: string): value is Role {
  return (ROLES as readonly string[]).includes(value);
}

/** Label for a role; unknown values fall back to "User". */
export function roleLabel(role: string): string {
  return isRole(role) ? ROLE_LABELS[role] : ROLE_LABELS.user;
}

/**
 * Badge text. Roles are self-declared: always "{Role} · not verified" until T-68 sets
 * role_verified on the server. `user` has no badge (null).
 */
export function roleBadgeText(role: string, verified: boolean): string | null {
  if (!isRole(role) || role === 'user') return null;
  return `${ROLE_LABELS[role]} · ${verified ? 'verified' : 'not verified'}`;
}

/** Error codes raised by the social tables and RPCs. */
export const SOCIAL_ERRORS = [
  'BANNED',
  'BLOCKED_WORD',
  'CONSENT_REQUIRED',
  'RATE_LIMIT',
  'INVALID_QUERY',
  'INVALID_ROLE',
] as const;
export type SocialError = (typeof SOCIAL_ERRORS)[number];

/** Plain-English message for a Postgres error message from the social calls. */
export function socialMessage(message: string | null | undefined): string {
  const m = message ?? '';
  if (m.includes('duplicate key') || m.includes('public_profiles_name_uq')) {
    return 'That name is taken. Try another.';
  }
  if (m.includes('BANNED')) return 'Your account cannot do this.';
  if (m.includes('BLOCKED_WORD')) return 'Please remove blocked words and try again.';
  if (m.includes('CONSENT_REQUIRED')) return 'Please agree to the latest terms first.';
  if (m.includes('RATE_LIMIT')) return 'Too many follows today. Try again tomorrow.';
  if (m.includes('row-level security')) return "You can't follow this person.";
  if (m.includes('violates check constraint')) return 'Check the name and bio length.';
  return "Couldn't save. Check internet and try again.";
}

/** The caller's own row (even when anonymous). */
export async function getOwnProfile(userId: string) {
  return supabase
    .from('public_profiles')
    .select('*')
    .eq('user_id', userId)
    .maybeSingle<SocialProfile>();
}

/** A visible profile: own, or public and not banned. null otherwise. */
export async function getProfileById(id: string) {
  return supabase
    .from('public_profiles')
    .select('*')
    .eq('user_id', id)
    .maybeSingle<SocialProfile>();
}

export interface ProfileInput {
  display_name: string;
  mode: 'public' | 'anonymous';
  role: Role;
  bio: string | null;
}

/** Creates or updates the caller's profile. role_verified and public_consent_at are server-only. */
export async function saveProfile(input: ProfileInput) {
  return supabase
    .from('public_profiles')
    .upsert(input, { onConflict: 'user_id' })
    .select()
    .single<SocialProfile>();
}

export async function searchProfiles(
  q: string,
  role: Role | null,
): Promise<RpcResult<SearchResult[]>> {
  const res = await supabase.rpc('search_profiles', { p_q: q, p_role: role ?? undefined });
  return { data: res.data as SearchResult[] | null, error: res.error };
}

export async function getProfileCounts(
  userId: string,
): Promise<RpcResult<{ followers: number; following: number }[]>> {
  const res = await supabase.rpc('profile_counts', { p_user: userId });
  return { data: res.data as { followers: number; following: number }[] | null, error: res.error };
}

export async function getProfileDishes(userId: string): Promise<RpcResult<ProfileDish[]>> {
  const res = await supabase.rpc('profile_dishes', { p_user: userId });
  return { data: res.data as ProfileDish[] | null, error: res.error };
}

/** Whether the caller follows `followeeId` (RLS: own edges only). */
export async function isFollowing(followeeId: string) {
  return supabase
    .from('follows')
    .select('followee_id')
    .eq('followee_id', followeeId)
    .maybeSingle<{ followee_id: string }>();
}

export async function followUser(followeeId: string) {
  return supabase.from('follows').insert({ followee_id: followeeId });
}

export async function unfollowUser(followeeId: string, followerId: string) {
  return supabase
    .from('follows')
    .delete()
    .eq('follower_id', followerId)
    .eq('followee_id', followeeId);
}
