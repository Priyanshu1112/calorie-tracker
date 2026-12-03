-- T-22: record of account deletions for the DPDP audit trail. No personal data:
-- user_hash is the sha256 (hex) of the user id. Clients have no access; only the service role writes.
create table public.deletion_log (
  id uuid primary key default gen_random_uuid(),
  deleted_at timestamptz not null default now(),
  user_hash text not null check (user_hash ~ '^[0-9a-f]{64}$')
);
alter table public.deletion_log enable row level security;
-- No policies for anon/authenticated, and default grants removed on top of that.
revoke all on public.deletion_log from public, anon, authenticated;
