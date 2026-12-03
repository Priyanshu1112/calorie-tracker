import type { Database } from '../types/db';
import { supabase } from './client';

export type PushSubscriptionRow = Database['public']['Tables']['push_subscriptions']['Row'];

// The active subscription row for this browser endpoint, if any (RLS limits it to the caller).
export async function getSubscription(endpoint: string) {
  return supabase
    .from('push_subscriptions')
    .select('*')
    .eq('endpoint', endpoint)
    .is('deleted_at', null)
    .maybeSingle<PushSubscriptionRow>();
}

// Saves (insert or update) the subscription for this endpoint. `remindAt` is 'HH:MM'.
export async function saveSubscription(sub: PushSubscriptionJSON, remindAt: string) {
  const endpoint = sub.endpoint;
  const p256dh = sub.keys?.p256dh;
  const auth = sub.keys?.auth;
  if (!endpoint || !p256dh || !auth) return { error: new Error('Incomplete push subscription') };
  const existing = await getSubscription(endpoint);
  if (existing.error) return { error: existing.error };
  if (existing.data) {
    return supabase
      .from('push_subscriptions')
      .update({ p256dh, auth, remind_at: remindAt, last_sent_on: null })
      .eq('id', existing.data.id);
  }
  return supabase
    .from('push_subscriptions')
    .insert({ id: crypto.randomUUID(), endpoint, p256dh, auth, remind_at: remindAt });
}

export async function updateRemindAt(id: string, remindAt: string) {
  return supabase.from('push_subscriptions').update({ remind_at: remindAt }).eq('id', id);
}

// "Delete" from the UI is a soft delete.
export async function removeSubscription(id: string) {
  return supabase
    .from('push_subscriptions')
    .update({ deleted_at: new Date().toISOString() })
    .eq('id', id);
}
