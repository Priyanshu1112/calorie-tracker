import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { useAnimeSettings } from '../hooks/useAnime';
import type { AnimeSettings } from '../hooks/useAnime';
import { useSession } from '../hooks/useSession';
import { loadSakuga } from './loadSakuga';

export interface AnimeState {
  /** Anime mode is enabled and the user has not asked the system for reduced motion. */
  on: boolean;
  /** The Sakuga elements are registered: only now may they replace the plain components. */
  ready: boolean;
  intensity: AnimeSettings['intensity'];
  sfx: boolean;
  reducedMotion: boolean;
}

// Outside a provider (tests, dev pages) Anime mode is simply off: the plain UI.
const OFF: AnimeState = {
  on: false,
  ready: false,
  intensity: 'normal',
  sfx: true,
  reducedMotion: false,
};

const AnimeContext = createContext<AnimeState>(OFF);

const REDUCED = '(prefers-reduced-motion: reduce)';

function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(() => window.matchMedia(REDUCED).matches);
  useEffect(() => {
    const mq = window.matchMedia(REDUCED);
    const onChange = () => setReduced(mq.matches);
    onChange();
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);
  return reduced;
}

export function AnimeProvider({ children }: { children: ReactNode }) {
  const { session } = useSession();
  const { settings } = useAnimeSettings(session?.user.id);
  const reducedMotion = useReducedMotion();
  const on = settings.enabled && !reducedMotion;
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    // Reduced motion or Anime mode off: the vendor code is never fetched.
    if (!on) return;
    let cancelled = false;
    loadSakuga().then(
      () => {
        if (!cancelled) setLoaded(true);
      },
      () => undefined, // offline or chunk missing: the plain components stay
    );
    return () => {
      cancelled = true;
    };
  }, [on]);

  const ready = on && loaded;

  useEffect(() => {
    if (!ready) return;
    // Battery: the vendor core runs its own frame loop; pause it while the tab is hidden.
    const sync = () => {
      if (window.SakugaFX) window.SakugaFX.paused = document.visibilityState === 'hidden';
    };
    sync();
    document.addEventListener('visibilitychange', sync);
    return () => document.removeEventListener('visibilitychange', sync);
  }, [ready]);

  const value = useMemo<AnimeState>(
    () => ({ on, ready, intensity: settings.intensity, sfx: settings.sfx, reducedMotion }),
    [on, ready, settings.intensity, settings.sfx, reducedMotion],
  );
  return <AnimeContext.Provider value={value}>{children}</AnimeContext.Provider>;
}

export function useAnime(): AnimeState {
  return useContext(AnimeContext);
}

/** True when the Sakuga elements may be drawn: Anime mode on, not reduced motion, files loaded. */
export function useSakuga(): boolean {
  const a = useAnime();
  return a.on && a.ready;
}
