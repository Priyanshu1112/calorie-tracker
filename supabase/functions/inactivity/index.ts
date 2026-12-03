import { adminClient } from '../_shared/supabase.ts';
import { handler } from './handler.ts';

// RESEND_API_KEY / RESEND_FROM are Edge Function secrets (never in git). Without the key no mail is sent.
const apiKey = Deno.env.get('RESEND_API_KEY') ?? '';

Deno.serve((req) =>
  handler(req, {
    adminClient,
    secret: Deno.env.get('REMINDERS_SECRET') ?? '',
    resend: apiKey ? { apiKey, from: Deno.env.get('RESEND_FROM') ?? '' } : null,
    fetch: (input, init) => fetch(input, init),
    now: () => new Date(),
  }),
);
