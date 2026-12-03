-- T-24: Web Push subscriptions and the 15-minute reminder cron.
create extension if not exists pg_net;
create extension if not exists pg_cron;

create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  endpoint text not null,
  p256dh text not null,
  auth text not null,
  remind_at time not null default '20:00',
  last_sent_on date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create unique index push_subscriptions_endpoint_uq on public.push_subscriptions(endpoint) where deleted_at is null;
create index push_subscriptions_user_idx on public.push_subscriptions(user_id);
create trigger push_subscriptions_updated_at before update on public.push_subscriptions
  for each row execute function public.set_updated_at();

alter table public.push_subscriptions enable row level security;
create policy push_subscriptions_select on public.push_subscriptions for select to authenticated using (user_id = auth.uid());
create policy push_subscriptions_insert on public.push_subscriptions for insert to authenticated with check (user_id = auth.uid());
create policy push_subscriptions_update on public.push_subscriptions for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy push_subscriptions_delete on public.push_subscriptions for delete to authenticated using (user_id = auth.uid());

-- Every 15 minutes call the send-reminders Edge Function. Locally the Vault secrets do not exist,
-- so the subselects are null and the job does nothing.
select cron.schedule('send-reminders', '*/15 * * * *', $$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'reminders_url'),
    headers := jsonb_build_object('x-reminders-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'reminders_secret'), 'content-type','application/json'),
    body := '{}'::jsonb);
$$);
