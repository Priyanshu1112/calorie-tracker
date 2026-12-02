-- T-31: recipes, recipe items, save_recipe RPC.

alter table public.user_foods add column recipe_id uuid;

create table public.recipes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null,
  servings int not null check (servings between 1 and 50),
  cooked_weight_g numeric check (cooked_weight_g > 0),
  oil_answered boolean not null default false,
  user_food_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (id, user_id),
  -- composite FK: a recipe can only point at the same user's user_food (RLS does not check FKs)
  foreign key (user_food_id, user_id) references public.user_foods (id, user_id)
);
alter table public.recipes enable row level security;
create policy recipes_select on public.recipes for select to authenticated using (user_id = auth.uid());
create policy recipes_insert on public.recipes for insert to authenticated with check (user_id = auth.uid());
create policy recipes_update on public.recipes for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy recipes_delete on public.recipes for delete to authenticated using (user_id = auth.uid());
create trigger recipes_updated_at before update on public.recipes
  for each row execute function public.set_updated_at();

alter table public.user_foods
  add constraint user_foods_recipe_fk foreign key (recipe_id) references public.recipes (id) on delete set null;

create table public.recipe_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  recipe_id uuid not null,
  food_id uuid references public.foods,
  user_food_id uuid,
  qty numeric not null check (qty > 0),
  unit text not null,
  grams numeric not null check (grams > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  check ((food_id is not null)::int + (user_food_id is not null)::int = 1),
  foreign key (recipe_id, user_id) references public.recipes (id, user_id) on delete cascade,
  foreign key (user_food_id, user_id) references public.user_foods (id, user_id)
);
create index recipe_items_recipe_idx on public.recipe_items(recipe_id);
alter table public.recipe_items enable row level security;
create policy recipe_items_select on public.recipe_items for select to authenticated using (user_id = auth.uid());
create policy recipe_items_insert on public.recipe_items for insert to authenticated with check (user_id = auth.uid());
create policy recipe_items_update on public.recipe_items for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy recipe_items_delete on public.recipe_items for delete to authenticated using (user_id = auth.uid());
create trigger recipe_items_updated_at before update on public.recipe_items
  for each row execute function public.set_updated_at();

-- save_recipe: one transaction. security invoker: RLS applies, so another user's rows are
-- invisible and an upsert onto them fails with 42501 (mapped to NOT_OWNER); a foreign
-- user_food_id in an item fails the composite FK, 23503 (mapped to NOT_OWNER).
create function public.save_recipe(p jsonb) returns uuid
language plpgsql security invoker set search_path = public as $$
declare
  r jsonb := p -> 'recipe';
  f jsonb := p -> 'food';
  rid uuid := (r ->> 'id')::uuid;
  fid uuid := (f ->> 'id')::uuid;
  item jsonb;
  item_ids uuid[];
begin
  if auth.uid() is null then
    raise exception 'NOT_OWNER' using errcode = '42501';
  end if;

  select coalesce(array_agg((i ->> 'id')::uuid), '{}') into item_ids from jsonb_array_elements(p -> 'items') i;

  if exists (select 1 from public.recipes where id = rid and user_id <> auth.uid())
     or exists (select 1 from public.user_foods where id = fid and user_id <> auth.uid())
     or exists (select 1 from public.recipe_items where id = any(item_ids) and user_id <> auth.uid())
     or exists (
       select 1 from public.user_foods u
       where u.user_id <> auth.uid()
         and u.id in (select (i ->> 'user_food_id')::uuid from jsonb_array_elements(p -> 'items') i)
     ) then
    raise exception 'NOT_OWNER' using errcode = '42501';
  end if;

  if not coalesce((r ->> 'oil_answered')::boolean, false) then
    raise exception 'OIL_NOT_ANSWERED' using errcode = 'P0001';
  end if;

  begin
    insert into public.user_foods (id, name, kcal_100g, protein_100g, fat_100g, carbs_100g, fiber_100g, portions)
    values (fid, f ->> 'name', (f ->> 'kcal_100g')::numeric, (f ->> 'protein_100g')::numeric,
            (f ->> 'fat_100g')::numeric, (f ->> 'carbs_100g')::numeric, (f ->> 'fiber_100g')::numeric,
            coalesce(f -> 'portions', '[]'::jsonb))
    on conflict (id) do update set
      name = excluded.name, kcal_100g = excluded.kcal_100g, protein_100g = excluded.protein_100g,
      fat_100g = excluded.fat_100g, carbs_100g = excluded.carbs_100g, fiber_100g = excluded.fiber_100g,
      portions = excluded.portions, deleted_at = null;

    insert into public.recipes (id, name, servings, cooked_weight_g, oil_answered, user_food_id)
    values (rid, r ->> 'name', (r ->> 'servings')::int, (r ->> 'cooked_weight_g')::numeric, true, fid)
    on conflict (id) do update set
      name = excluded.name, servings = excluded.servings, cooked_weight_g = excluded.cooked_weight_g,
      oil_answered = true, user_food_id = excluded.user_food_id, deleted_at = null;

    update public.user_foods set recipe_id = rid where id = fid;

    -- Intentional hard delete (exception to soft delete): items are rebuilt on every save.
    delete from public.recipe_items where recipe_id = rid and id <> all(item_ids);

    for item in select * from jsonb_array_elements(p -> 'items') loop
      insert into public.recipe_items (id, recipe_id, food_id, user_food_id, qty, unit, grams)
      values ((item ->> 'id')::uuid, rid, (item ->> 'food_id')::uuid, (item ->> 'user_food_id')::uuid,
              (item ->> 'qty')::numeric, item ->> 'unit', (item ->> 'grams')::numeric)
      on conflict (id) do update set
        recipe_id = excluded.recipe_id, food_id = excluded.food_id, user_food_id = excluded.user_food_id,
        qty = excluded.qty, unit = excluded.unit, grams = excluded.grams, deleted_at = null;
    end loop;
  exception
    when insufficient_privilege or foreign_key_violation then
      raise exception 'NOT_OWNER' using errcode = '42501';
  end;

  return rid;
end $$;
revoke execute on function public.save_recipe(jsonb) from public, anon;
grant execute on function public.save_recipe(jsonb) to authenticated;
