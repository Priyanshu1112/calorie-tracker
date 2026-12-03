let loading: Promise<void> | null = null;

/**
 * Loads the vendored Sakuga VFX custom elements (about 650 KB, most of it the toggle's frames).
 * Memoised. Never import this module's targets statically: they must stay in lazy chunks, and
 * Anime mode off or reduced motion must never reach this function.
 */
export function loadSakuga(): Promise<void> {
  loading ??= Promise.all([
    import('../vendor/sakuga-vfx/button.js'),
    import('../vendor/sakuga-vfx/toggle.js'),
    import('../vendor/sakuga-vfx/tabs.js'),
    import('../vendor/sakuga-vfx/toast.js'),
    import('../vendor/sakuga-vfx/progress.js'),
  ]).then(
    () => undefined,
    (err: unknown) => {
      loading = null; // allow a retry after a failed (offline) chunk fetch
      throw err;
    },
  );
  return loading;
}
