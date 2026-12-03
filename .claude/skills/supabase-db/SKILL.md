---
name: supabase-db
description: How to write Supabase migrations, RLS policies, RPCs and RLS tests for this project. Load for any task that touches supabase/ or src/api/.
---

# Supabase DB Rules

## Migration file pattern
`supabase/migrations/NNNN_short_name.sql`, never edit an applied migration; add a new one.

## User table template (copy exactly, change names)
```sql
create table public.weights (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  date date not null,
  kg numeric(5,2) not null check (kg between 25 and 300),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create unique index weights_user_date_uq on public.weights(user_id, date) where deleted_at is null;
create trigger weights_updated_at before update on public.weights
  for each row execute function public.set_updated_at();

alter table public.weights enable row level security;
create policy weights_select on public.weights for select to authenticated using (user_id = auth.uid());
create policy weights_insert on public.weights for insert to authenticated with check (user_id = auth.uid());
create policy weights_update on public.weights for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy weights_delete on public.weights for delete to authenticated using (user_id = auth.uid());
```

## Exceptions (from PLAN.md §9)
- `profiles`: no `id`; `user_id uuid primary key`.
- `adjustments`, `targets`: SELECT policy only. Writes only through `security definer` functions with `set search_path = public` that check `auth.uid()`.
- Every function you create: `revoke execute on function ... from public, anon;` then grant only to the roles that need it (`authenticated`, or none for cron-only functions).
- `security definer` / RPCs that receive ids must check each referenced row belongs to `auth.uid()` (foreign keys are NOT checked by RLS).
- `foods`, `exercises` (public): RLS on, `select to authenticated using (true)`, no write policies.

## Grants (mandatory for every new table)
Supabase grants anon/authenticated all privileges on new public tables, and RLS does not cover TRUNCATE. Migration 0015 trims the defaults, but every new table must still state its grants explicitly. Add after the policies:
```sql
-- user table: clients may only do CRUD (RLS limits rows); anon gets nothing
revoke all on public.weights from anon;
revoke truncate, references, trigger on public.weights from authenticated;
-- read-only table (foods, exercises, targets, adjustments, ...): also drop writes
revoke insert, update, delete on public.exercises from authenticated;
```
Add a pgTAP check (`truncate` as authenticated throws 42501; anon has 0 grants). Never grant TRUNCATE to a client role.

## RLS test (required for every new table) — pgTAP in `supabase/tests/`
Create user A and user B, insert a row as A, then as B assert: select returns 0 rows, update affects 0 rows, delete affects 0 rows, insert with A's user_id fails. Include `supabase/tests/_helpers.psql` (created in T-03, see its test-file shape).
To switch back to the service role inside a test, use `reset role;` (the `tests` schema is not usable as `authenticated`). `tests.as_user()` is called while still the postgres role.

## Client
- Only the anon key in the client, from `import.meta.env.VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY`.
- `service_role` key only in Edge Function secrets. Never in `src/`, never in git.
- Use client-generated `crypto.randomUUID()` ids and `upsert(..., { onConflict: 'id' })`.
- Always filter `.is('deleted_at', null)` on reads; "delete" from UI = set `deleted_at = now()` (except account deletion).
- After schema change run `npx supabase gen types typescript --local > src/types/db.ts`.
