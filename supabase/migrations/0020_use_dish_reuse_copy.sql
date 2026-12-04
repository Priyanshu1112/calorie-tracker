-- use_dish: repeat copies of the same dish reuse the caller's existing copy instead of creating
-- another "(community N)" recipe each time (logging from search calls use_dish on every log).
-- The link lives on the caller's own community_uses row (RLS: select own, no client writes).
alter table public.community_uses
  add column recipe_id uuid references public.recipes on delete set null;

create or replace function public.use_dish(p_id uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := public.community_guard();
  d public.community_dishes%rowtype;
  v_name text;
  n int := 1;
  v_food uuid := gen_random_uuid();
  v_recipe uuid := gen_random_uuid();
  v_existing uuid;
  final_g numeric;
  serv int;
begin
  select * into d from public.community_dishes
  where id = p_id and deleted_at is null and not hidden
    and (author_id is null or not public.is_banned(author_id));
  if not found then raise exception 'NOT_FOUND'; end if;

  -- Reuse the caller's live copy of this dish (not soft-deleted, still linked to a user food).
  select r.id into v_existing
  from public.community_uses u
  join public.recipes r on r.id = u.recipe_id and r.user_id = uid
  where u.dish_id = d.id and u.user_id = uid and r.deleted_at is null and r.user_food_id is not null;
  if v_existing is not null then return v_existing; end if;

  v_name := d.name || ' (community)';
  while exists (select 1 from public.user_foods where user_id = uid and name = v_name and deleted_at is null) loop
    n := n + 1;
    v_name := d.name || ' (community ' || n || ')';
  end loop;

  select coalesce(d.cooked_weight_g, sum(grams)) into final_g
  from public.community_dish_items where dish_id = d.id;
  serv := coalesce(d.servings, 1);

  insert into public.user_foods (id, user_id, name, kcal_100g, protein_100g, fat_100g, carbs_100g, fiber_100g, diet_tags, portions)
  values (v_food, uid, v_name, d.kcal_100g, d.protein_100g, d.fat_100g, d.carbs_100g, d.fiber_100g, d.diet_tags,
          jsonb_build_array(jsonb_build_object('unit', 'serving', 'grams', final_g / serv)));
  insert into public.recipes (id, user_id, name, servings, cooked_weight_g, oil_answered, user_food_id)
  values (v_recipe, uid, v_name, serv, d.cooked_weight_g, true, v_food);
  update public.user_foods set recipe_id = v_recipe where id = v_food and user_id = uid;
  insert into public.recipe_items (user_id, recipe_id, food_id, qty, unit, grams)
  select uid, v_recipe, i.food_id, i.grams, 'g', i.grams from public.community_dish_items i where i.dish_id = d.id;

  -- First use counts once; a re-copy (after deleting the old copy) only re-links the row.
  insert into public.community_uses (dish_id, user_id, recipe_id) values (d.id, uid, v_recipe)
  on conflict do nothing;
  if found then
    update public.community_dishes set used_count = used_count + 1 where id = d.id;
  else
    update public.community_uses set recipe_id = v_recipe where dish_id = d.id and user_id = uid;
  end if;
  return v_recipe;
end $$;
