import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  DIETS_PAGE_SIZE,
  commentDiet,
  copyDietToPlan,
  deleteDietComment,
  findPublicProfileId,
  getLatestWeightKg,
  getMyDietRating,
  getPostedDiet,
  listFollowedNames,
  listPostedDietComments,
  listPostedDietItems,
  listPostedDietsPage,
  publishDiet,
  rateDiet,
  reportDiet,
  reportDietComment,
  unpublishDiet,
} from '../api/postedDiets';
import type {
  DietType,
  PostedDiet,
  PostedDietComment,
  PostedDietItem,
  PublishInput,
} from '../api/postedDiets';
import type { ReportReason } from '../api/community';
import { getFoodsByIds } from '../api/foods';
import type { Food } from '../api/foods';
import { ageOn, localToday, weekStartMonday } from '../lib/dates';
import { bmr, tdee } from '../lib/targets';
import type { Activity } from '../lib/targets';
import { postedDietFit } from '../lib/postedDietFit';
import type { PostedDietFit } from '../lib/postedDietFit';
import type { Sex } from '../lib/safety';
import { useProfile } from './useProfile';
import { useSession } from './useSession';
import { useTarget } from './useTarget';

/** An Error that carries the Postgres error message and its detail (day list / reason). */
export class DietRpcError extends Error {
  details: string | null;
  constructor(error: { message: string; details?: string | null }) {
    super(error.message);
    this.details = error.details ?? null;
  }
}

function fail(error: { message: string; details?: string | null } | null): void {
  if (error) throw new DietRpcError(error);
}

export type DietsAccess = 'loading' | 'error' | 'flagged' | 'ok';

/**
 * Posted diets are for unflagged users only. The server already returns nothing for a flagged user;
 * the UI also never queries or lists anything for them (no hint of hidden content).
 */
export function useDietsAccess(): DietsAccess {
  const { session } = useSession();
  const { data: profile, isError } = useProfile(session?.user.id);
  if (isError) return 'error';
  if (!profile) return 'loading';
  return profile.safety_flags.length > 0 ? 'flagged' : 'ok';
}

export function usePostedDietList(opts: {
  enabled: boolean;
  tab: 'following' | 'all';
  dietType: DietType | null;
  authorName?: string;
}) {
  const followed = useQuery({
    queryKey: ['diets', 'followedNames'],
    enabled: opts.enabled && opts.tab === 'following',
    queryFn: async (): Promise<string[]> => {
      const { data, error } = await listFollowedNames();
      if (error) throw error;
      return data ?? ([] as string[]);
    },
  });
  const names = followed.data;
  const waitingForNames = opts.tab === 'following' && names === undefined;
  const none = opts.tab === 'following' && names !== undefined && names.length === 0;
  const list = useInfiniteQuery({
    queryKey: ['diets', 'list', opts.tab, opts.dietType, opts.authorName ?? null, names ?? null],
    enabled: opts.enabled && !waitingForNames && !none,
    initialPageParam: 0,
    queryFn: async ({ pageParam }): Promise<PostedDiet[]> => {
      const { data, error } = await listPostedDietsPage({
        page: pageParam,
        dietType: opts.dietType,
        authorNames: opts.tab === 'following' ? names : undefined,
        authorName: opts.authorName,
        sort: opts.tab === 'all' ? 'rating' : 'newest',
      });
      if (error) throw error;
      return (data ?? []) as PostedDiet[];
    },
    getNextPageParam: (last, pages) => (last.length === DIETS_PAGE_SIZE ? pages.length : undefined),
  });
  return {
    rows: none ? [] : (list.data?.pages.flat() ?? []),
    isPending: opts.enabled && (waitingForNames || (list.isPending && !none)),
    isError: followed.isError || list.isError,
    hasNextPage: list.hasNextPage,
    isFetchingNextPage: list.isFetchingNextPage,
    fetchNextPage: list.fetchNextPage,
    followsNobody: none,
  };
}

export function usePostedDiet(id: string, enabled: boolean) {
  return useQuery({
    queryKey: ['diets', 'diet', id],
    enabled,
    queryFn: async (): Promise<PostedDiet | null> => {
      const { data, error } = await getPostedDiet(id);
      if (error) throw error;
      return data;
    },
  });
}

export function usePostedDietItems(id: string, enabled: boolean) {
  return useQuery({
    queryKey: ['diets', 'items', id],
    enabled,
    queryFn: async (): Promise<PostedDietItem[]> => {
      const { data, error } = await listPostedDietItems(id);
      if (error) throw error;
      return data as PostedDietItem[];
    },
  });
}

/** Public foods behind a diet's items, for per-item and per-day nutrition. */
export function usePostedDietFoods(ids: readonly string[], enabled: boolean) {
  const unique = [...new Set(ids)].sort();
  return useQuery({
    queryKey: ['diets', 'foods', unique.join(',')],
    enabled: enabled && unique.length > 0,
    queryFn: async (): Promise<Food[]> => {
      const out: Food[] = [];
      for (let i = 0; i < unique.length; i += 100) {
        const { data, error } = await getFoodsByIds(unique.slice(i, i + 100));
        if (error) throw error;
        out.push(...((data ?? []) as Food[]));
      }
      return out;
    },
  });
}

export function usePostedDietComments(id: string, enabled: boolean) {
  return useQuery({
    queryKey: ['diets', 'comments', id],
    enabled,
    queryFn: async (): Promise<PostedDietComment[]> => {
      const { data, error } = await listPostedDietComments(id);
      if (error) throw error;
      return data as PostedDietComment[];
    },
  });
}

export function useMyDietRating(id: string, enabled: boolean) {
  return useQuery({
    queryKey: ['diets', 'myRating', id],
    enabled,
    queryFn: async (): Promise<number | null> => {
      const { data, error } = await getMyDietRating(id);
      if (error) throw error;
      return data?.useful ?? null;
    },
  });
}

/** The author's user id when a public profile with this exact display name exists (link target). */
export function useAuthorId(name: string | null, enabled: boolean) {
  return useQuery({
    queryKey: ['diets', 'authorId', name],
    enabled: enabled && name !== null,
    queryFn: async (): Promise<string | null> => {
      const { data, error } = await findPublicProfileId(name as string);
      if (error) throw error;
      return data?.user_id ?? null;
    },
  });
}

export type ViewerGate =
  | { status: 'loading' }
  | { status: 'no-targets' }
  | { status: 'ok' | 'below_floor' | 'over_deficit_cap' | 'over_surplus_cap' };

/**
 * The viewer's own limits (same numbers as copy_diet_to_plan on the server): needs a visible target,
 * a profile and a logged weight; otherwise "no-targets". `dayKcal` is the stored per-day kcal.
 */
export function useViewerGate(dayKcal: readonly number[] | null): ViewerGate {
  const { session } = useSession();
  const { data: profile } = useProfile(session?.user.id);
  const today = profile ? localToday(profile.timezone) : null;
  const target = useTarget(today);
  const weight = useQuery({
    queryKey: ['diets', 'latestWeight', session?.user.id],
    enabled: Boolean(session?.user.id),
    queryFn: async (): Promise<number | null> => {
      const { data, error } = await getLatestWeightKg();
      if (error) throw error;
      return data?.kg ?? null;
    },
  });
  if (!profile || today === null || target.isPending || weight.isPending || dayKcal === null) {
    return { status: 'loading' };
  }
  const t = target.data;
  if (!t || t.hidden || weight.data === null || weight.data === undefined) {
    return { status: 'no-targets' };
  }
  const sex = profile.sex as Sex;
  const b = bmr({ sex, kg: weight.data, cm: profile.height_cm, age: ageOn(profile.dob, today) });
  const fit: PostedDietFit = postedDietFit(dayKcal, {
    bmr: b,
    tdee: tdee(b, profile.activity as Activity),
    sex,
  });
  return { status: fit };
}

export function usePostedDietMutations() {
  const qc = useQueryClient();
  const refreshDiet = (id: string) => {
    void qc.invalidateQueries({ queryKey: ['diets', 'diet', id] });
    void qc.invalidateQueries({ queryKey: ['diets', 'list'] });
  };

  const publish = useMutation({
    mutationFn: async (input: PublishInput): Promise<string> => {
      const res = await publishDiet(input);
      fail(res.error);
      return res.data as string;
    },
    onSettled: () => void qc.invalidateQueries({ queryKey: ['diets'] }),
  });

  const unpublish = useMutation({
    mutationFn: async (id: string) => fail((await unpublishDiet(id)).error),
    onSettled: () => void qc.invalidateQueries({ queryKey: ['diets'] }),
  });

  const rate = useMutation({
    mutationFn: async (v: { id: string; useful: number }) =>
      fail((await rateDiet(v.id, v.useful)).error),
    onSettled: (_d, _e, v) => {
      void qc.invalidateQueries({ queryKey: ['diets', 'myRating', v.id] });
      refreshDiet(v.id);
    },
  });

  const comment = useMutation({
    mutationFn: async (v: { id: string; body: string }) =>
      fail((await commentDiet(v.id, v.body)).error),
    onSettled: (_d, _e, v) => void qc.invalidateQueries({ queryKey: ['diets', 'comments', v.id] }),
  });

  const removeComment = useMutation({
    mutationFn: async (v: { commentId: string; id: string }) =>
      fail((await deleteDietComment(v.commentId)).error),
    onSettled: (_d, _e, v) => void qc.invalidateQueries({ queryKey: ['diets', 'comments', v.id] }),
  });

  const report = useMutation({
    mutationFn: async (v: {
      target: { dietId: string } | { dietCommentId: string };
      reason: ReportReason;
      note?: string;
    }) => {
      const res =
        'dietId' in v.target
          ? await reportDiet(v.target.dietId, v.reason, v.note)
          : await reportDietComment(v.target.dietCommentId, v.reason, v.note);
      fail(res.error);
    },
  });

  // Copies the diet into the plan of the current local week. Nothing is ever logged.
  const copy = useMutation({
    mutationFn: async (v: { id: string; timezone: string }): Promise<string> => {
      const week = weekStartMonday(localToday(v.timezone));
      const res = await copyDietToPlan(v.id, week);
      fail(res.error);
      return res.data as string;
    },
    onSettled: () => void qc.invalidateQueries({ queryKey: ['mealPlan'] }),
  });

  return { publish, unpublish, rate, comment, removeComment, report, copy };
}
