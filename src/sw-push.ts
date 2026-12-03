/// <reference lib="webworker" />
declare const self: ServiceWorkerGlobalScope;

interface PushPayload {
  title: string;
  body: string;
  url: string;
}

function parsePayload(raw: string): PushPayload | null {
  try {
    const v: unknown = JSON.parse(raw);
    if (typeof v !== 'object' || v === null) return null;
    const { title, body, url } = v as Record<string, unknown>;
    if (typeof title !== 'string' || typeof body !== 'string' || typeof url !== 'string') return null;
    return { title, body, url };
  } catch {
    return null;
  }
}

// Adds the push and notification-click listeners. Wired into the service worker in T-25.
export function registerPushHandlers(): void {
  self.addEventListener('push', (event) => {
    const payload = event.data ? parsePayload(event.data.text()) : null;
    if (!payload) return;
    event.waitUntil(
      self.registration.showNotification(payload.title, {
        body: payload.body,
        data: { url: payload.url },
      }),
    );
  });

  self.addEventListener('notificationclick', (event) => {
    event.notification.close();
    const data: unknown = event.notification.data;
    const url =
      typeof data === 'object' && data !== null && typeof (data as { url?: unknown }).url === 'string'
        ? (data as { url: string }).url
        : '/today';
    event.waitUntil(
      self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async (wins) => {
        const open = wins[0];
        if (open) {
          await open.focus();
          if ('navigate' in open) await open.navigate(url);
          return;
        }
        await self.clients.openWindow(url);
      }),
    );
  });
}
