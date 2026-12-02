import { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { getProfile, touchActive } from '../api/profiles';
import type { Profile } from '../api/profiles';
import { localToday } from '../lib/dates';

const lastActiveKey = (userId: string) => `pc_last_active_${userId}`;

// Marks the user active at most once per local day. Storage failures are ignored.
function shouldTouch(userId: string, profile: Profile): string | null {
  let today: string;
  try {
    today = localToday(profile.timezone);
  } catch {
    return null;
  }
  try {
    if (localStorage.getItem(lastActiveKey(userId)) === today) return null;
  } catch {
    // storage unavailable: fall through and touch
  }
  return today;
}

export function useProfile(userId: string | undefined) {
  const query = useQuery({
    queryKey: ['profile', userId],
    enabled: Boolean(userId),
    queryFn: async (): Promise<Profile | null> => {
      const { data, error } = await getProfile();
      if (error) throw error;
      return data;
    },
  });

  const profile = query.data ?? null;
  useEffect(() => {
    if (!userId || !profile) return;
    const today = shouldTouch(userId, profile);
    if (!today) return;
    void touchActive(userId).then(({ error }) => {
      if (error) return;
      try {
        localStorage.setItem(lastActiveKey(userId), today);
      } catch {
        // ignore
      }
    });
  }, [userId, profile]);

  return query;
}
