/// <reference lib="webworker" />
import { cleanupOutdatedCaches, matchPrecache, precacheAndRoute } from 'workbox-precaching';
import type { PrecacheEntry } from 'workbox-precaching';
import { registerPushHandlers } from './sw-push';

declare const self: ServiceWorkerGlobalScope & { __WB_MANIFEST: Array<PrecacheEntry | string> };

cleanupOutdatedCaches();
// Only the built app shell is cached. Supabase API calls are never intercepted (no runtime caching).
precacheAndRoute(self.__WB_MANIFEST);

// Single-page app: answer page navigations from the cached shell so reloads work offline.
// Only same-origin navigations are handled; everything else goes straight to the network.
self.addEventListener('fetch', (event) => {
  if (event.request.mode !== 'navigate') return;
  if (new URL(event.request.url).origin !== self.location.origin) return;
  event.respondWith(
    fetch(event.request).catch(
      async () => (await matchPrecache('/index.html')) ?? Response.error(),
    ),
  );
});

registerPushHandlers();

self.addEventListener('message', (e) => {
  if (e.data === 'SKIP_WAITING') void self.skipWaiting();
});
