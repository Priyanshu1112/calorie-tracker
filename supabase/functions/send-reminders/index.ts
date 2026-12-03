import webpush from 'npm:web-push@3.6.7';
import { adminClient } from '../_shared/supabase.ts';
import { handler } from './handler.ts';
import type { Sender } from './handler.ts';

// VAPID keys come from Edge Function secrets (never in git).
webpush.setVapidDetails(
  Deno.env.get('VAPID_SUBJECT') ?? '',
  Deno.env.get('VAPID_PUBLIC_KEY') ?? '',
  Deno.env.get('VAPID_PRIVATE_KEY') ?? '',
);

const send: Sender = async (target, payload) => {
  await webpush.sendNotification(target, payload);
};

Deno.serve((req) =>
  handler(req, {
    adminClient,
    send,
    secret: Deno.env.get('REMINDERS_SECRET') ?? '',
    now: () => new Date(),
  }),
);
