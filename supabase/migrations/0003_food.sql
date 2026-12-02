-- T-07: food database, user foods, food logs, day status, meal templates.

create table public.foods (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  name_hi text,
  kcal_100g numeric not null check (kcal_100g >= 0 and kcal_100g <= 900),
  protein_100g numeric not null check (protein_100g >= 0),
  fat_100g numeric not null check (fat_100g >= 0),
  carbs_100g numeric not null check (carbs_100g >= 0),
  fiber_100g numeric check (fiber_100g >= 0),
  portions jsonb not null default '[]',
  diet_tags text[],
  source text not null,
  verified boolean not null default false,
  search tsvector generated always as (to_tsvector('simple', coalesce(name,'') || ' ' || coalesce(name_hi,''))) stored,
  created_at timestamptz not null default now()
);
create index foods_search_idx on public.foods using gin (search);
alter table public.foods enable row level security;
create policy foods_select on public.foods for select to authenticated using (true);

create table public.user_foods (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null,
  name_hi text,
  kcal_100g numeric not null check (kcal_100g >= 0 and kcal_100g <= 900),
  protein_100g numeric not null check (protein_100g >= 0),
  fat_100g numeric not null check (fat_100g >= 0),
  carbs_100g numeric not null check (carbs_100g >= 0),
  fiber_100g numeric check (fiber_100g >= 0),
  portions jsonb not null default '[]',
  diet_tags text[],
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
,
  unique (id, user_id)
);
create unique index user_foods_user_name_uq on public.user_foods(user_id, name) where deleted_at is null;
alter table public.user_foods enable row level security;
create policy user_foods_select on public.user_foods for select to authenticated using (user_id = auth.uid());
create policy user_foods_insert on public.user_foods for insert to authenticated with check (user_id = auth.uid());
create policy user_foods_update on public.user_foods for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy user_foods_delete on public.user_foods for delete to authenticated using (user_id = auth.uid());
create trigger user_foods_updated_at before update on public.user_foods
  for each row execute function public.set_updated_at();

create table public.food_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  date date not null,
  meal text check (meal in ('breakfast','lunch','snacks','dinner')),
  food_id uuid references public.foods,
  user_food_id uuid,
  quick_kcal int check (quick_kcal between 1 and 5000),
  name_snapshot text not null,
  qty numeric not null check (qty > 0),
  unit text not null,
  grams numeric not null,
  kcal numeric not null,
  protein_g numeric not null,
  fat_g numeric not null,
  carbs_g numeric not null,
  unverified boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
,
  check ((food_id is not null)::int + (user_food_id is not null)::int + (quick_kcal is not null)::int = 1),
  -- composite FK: a log can only point at the same user's user_food (RLS does not check FKs)
  foreign key (user_food_id, user_id) references public.user_foods (id, user_id)
);
create index food_logs_user_date_idx on public.food_logs(user_id, date);
alter table public.food_logs enable row level security;
create policy food_logs_select on public.food_logs for select to authenticated using (user_id = auth.uid());
create policy food_logs_insert on public.food_logs for insert to authenticated with check (user_id = auth.uid());
create policy food_logs_update on public.food_logs for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy food_logs_delete on public.food_logs for delete to authenticated using (user_id = auth.uid());
create trigger food_logs_updated_at before update on public.food_logs
  for each row execute function public.set_updated_at();

create table public.day_status (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  date date not null,
  complete boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz

);
create unique index day_status_user_date_uq on public.day_status(user_id, date) where deleted_at is null;
alter table public.day_status enable row level security;
create policy day_status_select on public.day_status for select to authenticated using (user_id = auth.uid());
create policy day_status_insert on public.day_status for insert to authenticated with check (user_id = auth.uid());
create policy day_status_update on public.day_status for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy day_status_delete on public.day_status for delete to authenticated using (user_id = auth.uid());
create trigger day_status_updated_at before update on public.day_status
  for each row execute function public.set_updated_at();

create table public.meal_templates (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
,
  unique (id, user_id)
);
alter table public.meal_templates enable row level security;
create policy meal_templates_select on public.meal_templates for select to authenticated using (user_id = auth.uid());
create policy meal_templates_insert on public.meal_templates for insert to authenticated with check (user_id = auth.uid());
create policy meal_templates_update on public.meal_templates for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy meal_templates_delete on public.meal_templates for delete to authenticated using (user_id = auth.uid());
create trigger meal_templates_updated_at before update on public.meal_templates
  for each row execute function public.set_updated_at();

create table public.meal_template_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  template_id uuid not null,
  food_id uuid references public.foods,
  user_food_id uuid,
  qty numeric not null check (qty > 0),
  unit text not null,
  grams numeric not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
,
  foreign key (template_id, user_id) references public.meal_templates (id, user_id) on delete cascade,
  foreign key (user_food_id, user_id) references public.user_foods (id, user_id)
);
create index meal_template_items_template_idx on public.meal_template_items(template_id);
alter table public.meal_template_items enable row level security;
create policy meal_template_items_select on public.meal_template_items for select to authenticated using (user_id = auth.uid());
create policy meal_template_items_insert on public.meal_template_items for insert to authenticated with check (user_id = auth.uid());
create policy meal_template_items_update on public.meal_template_items for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy meal_template_items_delete on public.meal_template_items for delete to authenticated using (user_id = auth.uid());
create trigger meal_template_items_updated_at before update on public.meal_template_items
  for each row execute function public.set_updated_at();
