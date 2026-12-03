import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  getSubscription,
  removeSubscription,
  saveSubscription,
  updateRemindAt,
} from '../../api/push';
import type { PushSubscriptionRow } from '../../api/push';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { Input } from '../../components/Input';
import { useToast } from '../../components/Toast';

const VAPID_PUBLIC_KEY = import.meta.env.VITE_VAPID_PUBLIC_KEY as string | undefined;
const DEFAULT_TIME = '20:00';

// Web Push wants the key as bytes; the env value is URL-safe base64.
export function urlBase64ToBytes(b64: string): Uint8Array<ArrayBuffer> {
  const padded = (b64 + '='.repeat((4 - (b64.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(padded);
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i += 1) out[i] = raw.charCodeAt(i);
  return out;
}

function needsHomeScreen(): boolean {
  const ios = /iPhone|iPad/.test(navigator.userAgent);
  const standalone =
    window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true;
  return ios && !standalone;
}

export default function Reminders() {
  const toast = useToast();
  const supported = 'PushManager' in window && 'serviceWorker' in navigator;
  const [row, setRow] = useState<PushSubscriptionRow | null>(null);
  const [time, setTime] = useState(DEFAULT_TIME);
  const [busy, setBusy] = useState(false);
  const [denied, setDenied] = useState(false);

  useEffect(() => {
    if (!supported) return;
    let cancelled = false;
    void (async () => {
      try {
        const reg = await navigator.serviceWorker.getRegistration();
        const sub = await reg?.pushManager.getSubscription();
        if (!sub) return;
        const { data } = await getSubscription(sub.endpoint);
        if (!cancelled && data) {
          setRow(data);
          setTime(data.remind_at.slice(0, 5));
        }
      } catch {
        // No registration yet: reminders are simply off.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [supported]);

  async function turnOn() {
    if (!VAPID_PUBLIC_KEY) {
      toast.show("Reminders aren't set up on this server yet.", 'error');
      return;
    }
    setBusy(true);
    try {
      // Permission is requested only here, on the click.
      const permission = await Notification.requestPermission();
      if (permission !== 'granted') {
        setDenied(true);
        return;
      }
      setDenied(false);
      const reg = await navigator.serviceWorker.ready;
      const sub =
        (await reg.pushManager.getSubscription()) ??
        (await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToBytes(VAPID_PUBLIC_KEY),
        }));
      const { error } = await saveSubscription(sub.toJSON(), time);
      if (error) {
        toast.show("Couldn't save. Check internet and try again.", 'error');
        return;
      }
      const { data } = await getSubscription(sub.endpoint);
      setRow(data);
      toast.show('Reminders are on.', 'success');
    } catch {
      toast.show("Couldn't turn on reminders. Try again.", 'error');
    } finally {
      setBusy(false);
    }
  }

  async function turnOff() {
    if (!row) return;
    setBusy(true);
    try {
      const reg = await navigator.serviceWorker.getRegistration();
      const sub = await reg?.pushManager.getSubscription();
      await sub?.unsubscribe();
      const { error } = await removeSubscription(row.id);
      if (error) {
        toast.show("Couldn't turn off. Check internet and try again.", 'error');
        return;
      }
      setRow(null);
      toast.show('Reminders are off.', 'success');
    } catch {
      toast.show("Couldn't turn off reminders. Try again.", 'error');
    } finally {
      setBusy(false);
    }
  }

  async function changeTime(next: string) {
    setTime(next);
    if (!row || !next) return;
    const { error } = await updateRemindAt(row.id, next);
    if (error) toast.show("Couldn't save the time. Try again.", 'error');
  }

  return (
    <main className="mx-auto flex max-w-xl flex-col gap-4 px-4 pt-4">
      <h1 className="text-[28px] font-semibold">Reminders</h1>
      <Card>
        <p className="text-sm text-muted dark:text-muted-dark">
          Get one notification a day at the time you pick, only if you haven't logged any food yet.
          You can turn it off any time.
        </p>
        {!supported ? (
          <p className="mt-3">Reminders aren't supported on this browser.</p>
        ) : (
          <>
            {needsHomeScreen() && (
              <p className="mt-3">
                On iPhone, first add this app to your Home Screen (iOS 16.4 or newer).
              </p>
            )}
            {denied && (
              <p role="alert" className="mt-3 text-danger">
                Notifications are blocked. Allow them in your browser's site settings, then try
                again.
              </p>
            )}
            <div className="mt-3 flex flex-col gap-3">
              <Input
                label="Remind me at"
                type="time"
                value={time}
                onChange={(e) => void changeTime(e.target.value)}
              />
              {row ? (
                <Button variant="secondary" loading={busy} onClick={() => void turnOff()}>
                  Turn off
                </Button>
              ) : (
                <Button loading={busy} onClick={() => void turnOn()}>
                  Turn on reminders
                </Button>
              )}
            </div>
          </>
        )}
      </Card>
      <Link to="/settings" className="min-h-[44px] text-sm underline">
        Back to settings
      </Link>
    </main>
  );
}
