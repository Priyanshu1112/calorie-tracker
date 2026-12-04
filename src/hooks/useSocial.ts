import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  followUser,
  getOwnProfile,
  getProfileById,
  getProfileCounts,
  getProfileDishes,
  isFollowing,
  saveProfile,
  searchProfiles,
  SEARCH_MIN_CHARS,
  unfollowUser,
} from '../api/social';
import type { ProfileDish, ProfileInput, Role, SearchResult, SocialProfile } from '../api/social';
import { useSession } from './useSession';

/** An Error that carries the Postgres error message. */
export class SocialError extends Error {}

function fail(error: { message: string } | null): void {
  if (error) throw new SocialError(error.message);
}

export function useOwnSocialProfile(userId: string | undefined) {
  return useQuery({
    queryKey: ['social', 'own', userId],
    enabled: !!userId,
    queryFn: async (): Promise<SocialProfile | null> => {
      const { data, error } = await getOwnProfile(userId as string);
      if (error) throw error;
      return data;
    },
  });
}

/** null = not public (anonymous, banned or missing). */
export function useSocialProfile(id: string) {
  return useQuery({
    queryKey: ['social', 'profile', id],
    queryFn: async (): Promise<SocialProfile | null> => {
      const { data, error } = await getProfileById(id);
      if (error) throw error;
      return data;
    },
  });
}

export function useProfileCounts(id: string, enabled: boolean) {
  return useQuery({
    queryKey: ['social', 'counts', id],
    enabled,
    queryFn: async () => {
      const { data, error } = await getProfileCounts(id);
      fail(error);
      return data?.[0] ?? { followers: 0, following: 0 };
    },
  });
}

export function useProfileDishes(id: string, enabled: boolean) {
  return useQuery({
    queryKey: ['social', 'dishes', id],
    enabled,
    queryFn: async (): Promise<ProfileDish[]> => {
      const { data, error } = await getProfileDishes(id);
      fail(error);
      return data ?? [];
    },
  });
}

/** People search; only runs for 2 or more characters. */
export function usePeopleSearch(text: string, role: Role | null) {
  const q = text.trim();
  return useQuery({
    queryKey: ['social', 'search', q, role],
    enabled: q.length >= SEARCH_MIN_CHARS,
    queryFn: async (): Promise<SearchResult[]> => {
      const { data, error } = await searchProfiles(q, role);
      fail(error);
      return data ?? [];
    },
  });
}

export function useIsFollowing(followeeId: string) {
  return useQuery({
    queryKey: ['social', 'following', followeeId],
    queryFn: async (): Promise<boolean> => {
      const { data, error } = await isFollowing(followeeId);
      if (error) throw error;
      return data !== null;
    },
  });
}

export function useFollowMutation(followeeId: string) {
  const qc = useQueryClient();
  const { session } = useSession();
  return useMutation({
    mutationFn: async (follow: boolean) => {
      if (follow) fail((await followUser(followeeId)).error);
      else fail((await unfollowUser(followeeId, session?.user.id ?? '')).error);
    },
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: ['social', 'following', followeeId] });
      void qc.invalidateQueries({ queryKey: ['social', 'counts', followeeId] });
      void qc.invalidateQueries({ queryKey: ['social', 'search'] });
    },
  });
}

export function useSaveSocialProfile() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: ProfileInput): Promise<SocialProfile> => {
      const { data, error } = await saveProfile(input);
      fail(error);
      return data as SocialProfile;
    },
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: ['social'] });
      void qc.invalidateQueries({ queryKey: ['community'] });
    },
  });
}
