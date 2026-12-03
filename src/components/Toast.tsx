import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { useAnime } from '../anime/AnimeContext';
import type { SakugaToastElement } from '../vendor/sakuga-vfx/sakuga.d.ts';

export type ToastKind = 'info' | 'success' | 'error';

interface ToastItem {
  id: number;
  message: string;
  kind: ToastKind;
}

interface ToastApi {
  show: (message: string, kind?: ToastKind) => void;
}

const ToastContext = createContext<ToastApi | null>(null);

const HIDE_AFTER_MS = 4000;

const kindClass: Record<ToastKind, string> = {
  info: 'border-muted/40',
  success: 'border-primary',
  error: 'border-danger',
};

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const nextId = useRef(1);
  const timers = useRef<number[]>([]);
  const anime = useAnime();
  const animeToast = anime.on && anime.ready;
  const sakugaRef = useRef<SakugaToastElement>(null);

  const show = useCallback(
    (message: string, kind: ToastKind = 'info') => {
      // Anime mode: only success toasts are celebrated; errors and info stay plain.
      if (animeToast && kind === 'success' && sakugaRef.current) {
        sakugaRef.current.show(message);
        return;
      }
      const id = nextId.current++;
      setItems((prev) => [...prev, { id, message, kind }]);
      timers.current.push(
        window.setTimeout(() => setItems((prev) => prev.filter((t) => t.id !== id)), HIDE_AFTER_MS),
      );
    },
    [animeToast],
  );

  useEffect(() => {
    const pending = timers.current;
    return () => pending.forEach((t) => window.clearTimeout(t));
  }, []);

  return (
    <ToastContext.Provider value={{ show }}>
      {children}
      {animeToast && (
        <sakuga-toast
          ref={sakugaRef}
          style={{
            position: 'fixed',
            left: '50%',
            bottom: 80,
            translate: '-50% 0',
            zIndex: 50,
            pointerEvents: 'none',
          }}
        />
      )}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 bottom-20 z-50 flex flex-col items-center gap-2 px-4"
      >
        {items.map((t) => (
          <div
            key={t.id}
            className={`pointer-events-auto rounded-card border bg-surface px-4 py-3 text-sm text-text shadow dark:bg-surface-dark dark:text-text-dark ${kindClass[t.kind]}`}
          >
            {t.message}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastApi {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used inside ToastProvider');
  return ctx;
}
