-- T-61b: suggested 7-day meal plans (a plan per local week) and their items.
-- A plan only suggests; nothing is logged until the user taps "Log this".

create table public.meal_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  week_start date not null,
  -- snapshot of the target the plan was built for
  target_kcal int not null,
  target_protein_g int not null,
  target_fat_g int not null,
  target_carbs_g int not null,
  diet_type text not null check (diet_type in ('veg','egg','nonveg','jain')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (id, user_id)
);
create unique index meal_plans_user_week_uq on public.meal_plans(user_id, week_start) where deleted_at is null;
create trigger meal_plans_updated_at before update on public.meal_plans
  for each row execute function public.set_updated_at();

alter table public.meal_plans enable row level security;
create policy meal_plans_select on public.meal_plans for select to authenticated using (user_id = auth.uid());
create policy meal_plans_insert on public.meal_plans for insert to authenticated with check (user_id = auth.uid());
create policy meal_plans_update on public.meal_plans for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy meal_plans_delete on public.meal_plans for delete to authenticated using (user_id = auth.uid());

create table public.meal_plan_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  plan_id uuid not null,
  day_index smallint not null check (day_index between 0 and 6),
  meal text not null check (meal in ('breakfast','lunch','snacks','dinner')),
  food_id uuid references public.foods,
  user_food_id uuid,
  recipe_id uuid,
  name_snapshot text not null,
  qty numeric not null check (qty > 0),
  unit text not null,
  grams numeric not null check (grams > 0),
  kcal numeric not null,
  protein_g numeric not null,
  fat_g numeric not null,
  carbs_g numeric not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  check ((food_id is not null)::int + (user_food_id is not null)::int + (recipe_id is not null)::int = 1),
  -- composite FKs: an item can only point at the same user's plan, own food or recipe (RLS does not check FKs)
  foreign key (plan_id, user_id) references public.meal_plans (id, user_id) on delete cascade,
  foreign key (user_food_id, user_id) references public.user_foods (id, user_id),
  foreign key (recipe_id, user_id) references public.recipes (id, user_id)
);
create index meal_plan_items_plan_idx on public.meal_plan_items(plan_id);
create trigger meal_plan_items_updated_at before update on public.meal_plan_items
  for each row execute function public.set_updated_at();

alter table public.meal_plan_items enable row level security;
create policy meal_plan_items_select on public.meal_plan_items for select to authenticated using (user_id = auth.uid());
create policy meal_plan_items_insert on public.meal_plan_items for insert to authenticated with check (user_id = auth.uid());
create policy meal_plan_items_update on public.meal_plan_items for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy meal_plan_items_delete on public.meal_plan_items for delete to authenticated using (user_id = auth.uid());

-- user tables: clients may only do CRUD (RLS limits rows); anon gets nothing; no TRUNCATE
revoke all on public.meal_plans from anon;
revoke truncate, references, trigger on public.meal_plans from authenticated;
revoke all on public.meal_plan_items from anon;
revoke truncate, references, trigger on public.meal_plan_items from authenticated;
