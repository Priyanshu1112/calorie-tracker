import { useRegisterSW } from 'virtual:pwa-register/react';

// "New version available" toast; the service worker only swaps after the user taps Reload.
export function UpdatePrompt() {
  const {
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW();
  if (!needRefresh) return null;
  return (
    <div role="status" className="fixed inset-x-0 bottom-20 z-50 flex justify-center px-4">
      <div className="flex items-center gap-3 rounded-card border border-primary bg-surface px-4 py-3 text-sm text-text shadow dark:bg-surface-dark dark:text-text-dark">
        <span>New version available —</span>
        <button
          type="button"
          onClick={() => void updateServiceWorker(true)}
          className="min-h-[44px] min-w-[44px] rounded-card px-3 font-semibold text-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
        >
          Reload
        </button>
      </div>
    </div>
  );
}
