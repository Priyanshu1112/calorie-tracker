import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  COMMENTS_PAGE_SIZE,
  commentDish,
  deleteComment,
  findDishByNormalizedName,
  getCommunityDish,
  getMyPublicProfile,
  getMyRating,
  listCommentsPage,
  listCommunityDishItems,
  listMyDishes,
  rateDish,
  reportComment,
  reportDish,
  saveDisplayName,
  searchCommunityDishes,
  shareRecipe,
  unshareDish,
  useDish as copyDish,
} from '../api/community';
import type {
  CommunityComment,
  CommunityDish,
  CommunityDishItem,
  ReportReason,
} from '../api/community';
import { searchWords } from '../lib/foodSearch';
import { useProfile } from './useProfile';
import { useSession } from './useSession';
import { useTarget } from './useTarget';
import { localToday } from '../lib/dates';

/** An Error that carries the RPC error message (the community error code). */
export class CommunityRpcError extends Error {}

function fail(error: { message: string } | null): void {
  if (error) throw new CommunityRpcError(error.message);
}

/**
 * Same rule as the Foods page: flagged users, a hidden target, or a target that is not loaded yet
 * never see calorie numbers.
 */
export function useHideKcal(): boolean {
  const { session } = useSession();
  const { data: profile } = useProfile(session?.user.id);
  const target = useTarget(localToday(profile?.timezone ?? 'UTC'));
  if (!profile) return true;
  return (
    profile.safety_flags.length > 0 || target.data === undefined || target.data?.hidden === true
  );
}

export function useCommunityDish(dishId: string) {
  return useQuery({
    queryKey: ['community', 'dish', dishId],
    queryFn: async (): Promise<CommunityDish | null> => {
      const { data, error } = await getCommunityDish(dishId);
      if (error) throw error;
      return data;
    },
  });
}

export function useCommunityItems(dishId: string) {
  return useQuery({
    queryKey: ['community', 'items', dishId],
    queryFn: async () => {
      const { data, error } = await listCommunityDishItems(dishId);
      if (error) throw error;
      return data as CommunityDishItem[];
    },
  });
}

export function useCommunityComments(dishId: string) {
  return useInfiniteQuery({
    queryKey: ['community', 'comments', dishId],
    initialPageParam: 0,
    queryFn: async ({ pageParam }): Promise<CommunityComment[]> => {
      const { data, error } = await listCommentsPage(dishId, pageParam);
      if (error) throw error;
      return data as CommunityComment[];
    },
    getNextPageParam: (last, pages) =>
      last.length === COMMENTS_PAGE_SIZE ? pages.length : undefined,
  });
}

export function useMyRating(dishId: string) {
  return useQuery({
    queryKey: ['community', 'myRating', dishId],
    queryFn: async (): Promise<number | null> => {
      const { data, error } = await getMyRating(dishId);
      if (error) throw error;
      return data?.accuracy ?? null;
    },
  });
}

export function useMyDishes() {
  return useQuery({
    queryKey: ['community', 'mine'],
    queryFn: async (): Promise<CommunityDish[]> => {
      const { data, error } = await listMyDishes();
      if (error) throw error;
      return data as CommunityDish[];
    },
  });
}

export function useMyPublicProfile() {
  return useQuery({
    queryKey: ['community', 'myProfile'],
    queryFn: async () => {
      const { data, error } = await getMyPublicProfile();
      if (error) throw error;
      return data;
    },
  });
}

/** Community search results (max 10) for the Search tab; only when `enabled`. */
export function useCommunitySearch(debouncedText: string, dietType: string, enabled: boolean) {
  const words = searchWords(debouncedText);
  return useQuery({
    queryKey: ['community', 'search', words.join(' '), dietType],
    enabled: enabled && words.length > 0,
    queryFn: async (): Promise<CommunityDish[]> => {
      const { data, error } = await searchCommunityDishes(words, dietType);
      if (error) throw error;
      return data as CommunityDish[];
    },
  });
}

/** Link target for a DUPLICATE share error. */
export async function findDuplicateDishId(normalizedName: string): Promise<string | null> {
  const { data } = await findDishByNormalizedName(normalizedName);
  return data?.id ?? null;
}

export function useCommunityMutations() {
  const qc = useQueryClient();
  const refreshDish = (id: string) => {
    void qc.invalidateQueries({ queryKey: ['community', 'dish', id] });
    void qc.invalidateQueries({ queryKey: ['community', 'search'] });
    void qc.invalidateQueries({ queryKey: ['community', 'mine'] });
  };

  const share = useMutation({
    mutationFn: async (v: { recipeId: string; showAuthor: boolean }): Promise<string> => {
      const res = await shareRecipe(v.recipeId, v.showAuthor);
      fail(res.error);
      return res.data as string;
    },
    onSettled: () => void qc.invalidateQueries({ queryKey: ['community'] }),
  });

  const unshare = useMutation({
    mutationFn: async (dishId: string) => fail((await unshareDish(dishId)).error),
    onSettled: () => void qc.invalidateQueries({ queryKey: ['community'] }),
  });

  const rate = useMutation({
    mutationFn: async (v: { dishId: string; accuracy: number }) =>
      fail((await rateDish(v.dishId, v.accuracy)).error),
    onSettled: (_d, _e, v) => {
      void qc.invalidateQueries({ queryKey: ['community', 'myRating', v.dishId] });
      refreshDish(v.dishId);
    },
  });

  const comment = useMutation({
    mutationFn: async (v: { dishId: string; body: string }) =>
      fail((await commentDish(v.dishId, v.body)).error),
    onSettled: (_d, _e, v) =>
      void qc.invalidateQueries({ queryKey: ['community', 'comments', v.dishId] }),
  });

  const removeComment = useMutation({
    mutationFn: async (v: { commentId: string; dishId: string }) =>
      fail((await deleteComment(v.commentId)).error),
    onSettled: (_d, _e, v) =>
      void qc.invalidateQueries({ queryKey: ['community', 'comments', v.dishId] }),
  });

  const report = useMutation({
    mutationFn: async (v: {
      target: { dishId: string } | { commentId: string };
      reason: ReportReason;
      note?: string;
    }) => {
      const res =
        'dishId' in v.target
          ? await reportDish(v.target.dishId, v.reason, v.note)
          : await reportComment(v.target.commentId, v.reason, v.note);
      fail(res.error);
    },
  });

  // "Copy to my recipes": returns the new recipe id; the recipe and its food now exist for the user.
  const copy = useMutation({
    mutationFn: async (dishId: string): Promise<string> => {
      const res = await copyDish(dishId);
      fail(res.error);
      return res.data as string;
    },
    onSettled: (_d, _e, dishId) => {
      refreshDish(dishId);
      void qc.invalidateQueries({ queryKey: ['recipes'] });
      void qc.invalidateQueries({ queryKey: ['userFoods'] });
      void qc.invalidateQueries({ queryKey: ['foodSearch'] });
    },
  });

  const setName = useMutation({
    mutationFn: async (name: string) => fail((await saveDisplayName(name.trim())).error),
    onSettled: () => void qc.invalidateQueries({ queryKey: ['community'] }),
  });

  return { share, unshare, rate, comment, removeComment, report, copy, setName };
}
