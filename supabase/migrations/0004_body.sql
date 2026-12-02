-- T-08: body weights + measurements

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

create table public.measurements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  date date not null,
  waist_cm numeric(5,1) check (waist_cm between 20 and 250),
  chest_cm numeric(5,1) check (chest_cm between 20 and 250),
  arm_cm numeric(5,1) check (arm_cm between 20 and 250),
  shoulder_cm numeric(5,1) check (shoulder_cm between 20 and 250),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create unique index measurements_user_date_uq on public.measurements(user_id, date) where deleted_at is null;
create trigger measurements_updated_at before update on public.measurements
  for each row execute function public.set_updated_at();

alter table public.measurements enable row level security;
create policy measurements_select on public.measurements for select to authenticated using (user_id = auth.uid());
create policy measurements_insert on public.measurements for insert to authenticated with check (user_id = auth.uid());
create policy measurements_update on public.measurements for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy measurements_delete on public.measurements for delete to authenticated using (user_id = auth.uid());
