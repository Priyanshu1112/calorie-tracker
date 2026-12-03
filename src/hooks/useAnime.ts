import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { getAnimeProfile, saveAnimeProfile } from '../api/anime';
import type { AnimeProfile } from '../api/anime';
import { useToast } from '../components/Toast';

/** The settings the user has when no row exists (same as the SQL defaults). Anime mode is off. */
export type AnimeSettings = Omit<
  AnimeProfile,
  'id' | 'user_id' | 'created_at' | 'updated_at' | 'deleted_at'
>;

export const ANIME_DEFAULTS: AnimeSettings = {
  enabled: false,
  intensity: 'normal',
  sfx: true,
  theme: 'goal',
  aura_color: 'goal',
  outfit: 'tee',
  pose: 'stand',
  skin_tone: 4,
  hair_color: 'black',
  hair_length: 'short',
  face_shape: 'oval',
  beard: 'none',
  glasses: false,
  body_shoulder: 0,
  body_chest: 0,
  body_arm: 0,
  body_waist: 0,
  body_fat: 0,
  body_week: null,
  rank: null,
  rank_week: null,
};

function pickSettings(row: AnimeProfile): AnimeSettings {
  const out: AnimeSettings = { ...ANIME_DEFAULTS };
  for (const k of Object.keys(ANIME_DEFAULTS) as (keyof AnimeSettings)[]) {
    Object.assign(out, { [k]: row[k] });
  }
  return out;
}

const key = (userId: string | undefined) => ['anime', userId];

export function useAnimeProfile(userId: string | undefined) {
  return useQuery({
    queryKey: key(userId),
    enabled: Boolean(userId),
    queryFn: async (): Promise<AnimeProfile | null> => {
      const res = await getAnimeProfile(userId as string);
      if (res.error) throw res.error;
      return res.data as AnimeProfile | null;
    },
  });
}

/** Current settings: the saved row, or the defaults when there is none. */
export function useAnimeSettings(userId: string | undefined) {
  const q = useAnimeProfile(userId);
  const settings: AnimeSettings = q.data ?? ANIME_DEFAULTS;
  return { ...q, settings };
}

export function useSaveAnimeProfile(userId: string | undefined) {
  const qc = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationFn: async (patch: Partial<AnimeSettings>) => {
      // onMutate has already put the optimistic row (with its id) in the cache.
      const current = qc.getQueryData<AnimeProfile | null>(key(userId)) ?? null;
      const settings: AnimeSettings = { ...ANIME_DEFAULTS, ...patch };
      const merged = current ? { ...pickSettings(current), ...patch } : settings;
      const res = await saveAnimeProfile({
        ...merged,
        id: current?.id ?? crypto.randomUUID(),
      });
      if (res.error) throw res.error;
      return res.data as AnimeProfile;
    },
    onMutate: async (patch) => {
      await qc.cancelQueries({ queryKey: key(userId) });
      const prev = qc.getQueryData<AnimeProfile | null>(key(userId)) ?? null;
      const now = new Date().toISOString();
      const base: AnimeProfile = prev ?? {
        ...ANIME_DEFAULTS,
        id: crypto.randomUUID(),
        user_id: userId ?? '',
        created_at: now,
        updated_at: now,
        deleted_at: null,
      };
      qc.setQueryData<AnimeProfile | null>(key(userId), { ...base, ...patch });
      return { prev };
    },
    onError: (_e, _p, ctx) => {
      qc.setQueryData(key(userId), ctx?.prev ?? null);
      toast.show("Couldn't save. Check internet and try again.", 'error');
    },
    onSettled: () => qc.invalidateQueries({ queryKey: key(userId) }),
  });
}
