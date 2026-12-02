begin;
\ir _helpers.psql
select plan(26);

select tests.create_user('a@test.dev') as a \gset
select tests.create_user('b@test.dev') as b \gset

insert into public.foods (id, name, kcal_100g, protein_100g, fat_100g, carbs_100g, source, verified)
values ('00000000-0000-0000-0000-0000000000f1', 'Toor dal', 343, 22, 1.5, 62, 'test', true),
       ('00000000-0000-0000-0000-0000000000f2', 'Ghee', 900, 0, 100, 0, 'test', true);

select tests.as_user(:'a');
select is(public.save_recipe($j${
  "recipe": {"id": "00000000-0000-0000-0000-0000000000c1", "name": "Dal", "servings": 4, "cooked_weight_g": 450, "oil_answered": true},
  "items": [
    {"id": "00000000-0000-0000-0000-0000000000d1", "food_id": "00000000-0000-0000-0000-0000000000f1", "user_food_id": null, "qty": 100, "unit": "g", "grams": 100},
    {"id": "00000000-0000-0000-0000-0000000000d2", "food_id": "00000000-0000-0000-0000-0000000000f2", "user_food_id": null, "qty": 13, "unit": "g", "grams": 13},
    {"id": "00000000-0000-0000-0000-0000000000d3", "food_id": "00000000-0000-0000-0000-0000000000f1", "user_food_id": null, "qty": 50, "unit": "g", "grams": 50}
  ],
  "food": {"id": "00000000-0000-0000-0000-0000000000e1", "name": "Dal (recipe)", "kcal_100g": 102, "protein_100g": 5, "fat_100g": 3, "carbs_100g": 12, "fiber_100g": 2, "portions": [{"unit": "serving", "grams": 112.5}]}
}$j$::jsonb), '00000000-0000-0000-0000-0000000000c1'::uuid, 'save_recipe returns recipe id');
select is((select count(*)::int from public.recipes), 1, '1 recipe row');
select is((select count(*)::int from public.recipe_items), 3, '3 item rows');
select is((select recipe_id from public.user_foods where id = '00000000-0000-0000-0000-0000000000e1'),
  '00000000-0000-0000-0000-0000000000c1'::uuid, 'user_food linked to recipe');
select is((select user_food_id from public.recipes where id = '00000000-0000-0000-0000-0000000000c1'),
  '00000000-0000-0000-0000-0000000000e1'::uuid, 'recipe linked to user_food');

-- second save with one item removed
select lives_ok($j$select public.save_recipe('{
  "recipe": {"id": "00000000-0000-0000-0000-0000000000c1", "name": "Dal", "servings": 4, "cooked_weight_g": 450, "oil_answered": true},
  "items": [
    {"id": "00000000-0000-0000-0000-0000000000d1", "food_id": "00000000-0000-0000-0000-0000000000f1", "user_food_id": null, "qty": 100, "unit": "g", "grams": 100},
    {"id": "00000000-0000-0000-0000-0000000000d2", "food_id": "00000000-0000-0000-0000-0000000000f2", "user_food_id": null, "qty": 13, "unit": "g", "grams": 13}
  ],
  "food": {"id": "00000000-0000-0000-0000-0000000000e1", "name": "Dal (recipe)", "kcal_100g": 102, "protein_100g": 5, "fat_100g": 3, "carbs_100g": 12, "fiber_100g": 2, "portions": [{"unit": "serving", "grams": 112.5}]}
}'::jsonb)$j$, 'second save lives');
select is((select count(*)::int from public.recipe_items), 2, 'removed item hard-deleted');
select is((select count(*)::int from public.recipes), 1, 'still 1 recipe');
select is((select count(*)::int from public.user_foods), 1, 'still 1 user_food');

-- oil not answered
select throws_ok($j$select public.save_recipe('{
  "recipe": {"id": "00000000-0000-0000-0000-0000000000c2", "name": "Rice", "servings": 2, "cooked_weight_g": null, "oil_answered": false},
  "items": [{"id": "00000000-0000-0000-0000-0000000000d4", "food_id": "00000000-0000-0000-0000-0000000000f1", "user_food_id": null, "qty": 100, "unit": "g", "grams": 100}],
  "food": {"id": "00000000-0000-0000-0000-0000000000e2", "name": "Rice (recipe)", "kcal_100g": 100, "protein_100g": 2, "fat_100g": 1, "carbs_100g": 20, "fiber_100g": null, "portions": []}
}'::jsonb)$j$, 'P0001', 'OIL_NOT_ANSWERED', 'oil_answered false raises');
select is((select count(*)::int from public.recipes), 1, 'nothing saved when oil not answered');

-- B cannot see or touch A rows
reset role;
select tests.as_user(:'b');
select is((select count(*)::int from public.recipes), 0, 'B cannot select A recipes');
with u as (update public.recipes set name = 'x' returning 1) select is((select count(*)::int from u), 0, 'B update recipes affects 0 rows');
with d as (delete from public.recipes returning 1) select is((select count(*)::int from d), 0, 'B delete recipes affects 0 rows');
select throws_ok(format($q$insert into public.recipes (user_id, name, servings) values (%L, 'Z', 1)$q$, :'a'), '42501', null, 'B cannot insert recipes with A user_id');
select is((select count(*)::int from public.recipe_items), 0, 'B cannot select A recipe_items');
with u as (update public.recipe_items set qty = 9 returning 1) select is((select count(*)::int from u), 0, 'B update recipe_items affects 0 rows');
with d as (delete from public.recipe_items returning 1) select is((select count(*)::int from d), 0, 'B delete recipe_items affects 0 rows');
select throws_ok(format($q$insert into public.recipe_items (user_id, recipe_id, food_id, qty, unit, grams) values (%L, '00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-0000000000f1', 1, 'g', 1)$q$, :'a'), '42501', null, 'B cannot insert recipe_items with A user_id');

-- B calls save_recipe with A's recipe id
select throws_ok($j$select public.save_recipe('{
  "recipe": {"id": "00000000-0000-0000-0000-0000000000c1", "name": "Mine", "servings": 2, "cooked_weight_g": null, "oil_answered": true},
  "items": [{"id": "00000000-0000-0000-0000-0000000000d9", "food_id": "00000000-0000-0000-0000-0000000000f1", "user_food_id": null, "qty": 1, "unit": "g", "grams": 1}],
  "food": {"id": "00000000-0000-0000-0000-0000000000e9", "name": "Mine", "kcal_100g": 1, "protein_100g": 1, "fat_100g": 1, "carbs_100g": 1, "fiber_100g": null, "portions": []}
}'::jsonb)$j$, '42501', 'NOT_OWNER', 'B with A recipe id -> NOT_OWNER');
-- B uses A's user_food as an item
select throws_ok($j$select public.save_recipe('{
  "recipe": {"id": "00000000-0000-0000-0000-0000000000c3", "name": "Mine", "servings": 2, "cooked_weight_g": null, "oil_answered": true},
  "items": [{"id": "00000000-0000-0000-0000-0000000000d8", "food_id": null, "user_food_id": "00000000-0000-0000-0000-0000000000e1", "qty": 1, "unit": "g", "grams": 1}],
  "food": {"id": "00000000-0000-0000-0000-0000000000e8", "name": "Mine", "kcal_100g": 1, "protein_100g": 1, "fat_100g": 1, "carbs_100g": 1, "fiber_100g": null, "portions": []}
}'::jsonb)$j$, '42501', 'NOT_OWNER', 'B with A user_food_id in item -> NOT_OWNER');
-- B uses A's food id as its own food
select throws_ok($j$select public.save_recipe('{
  "recipe": {"id": "00000000-0000-0000-0000-0000000000c4", "name": "Mine", "servings": 2, "cooked_weight_g": null, "oil_answered": true},
  "items": [{"id": "00000000-0000-0000-0000-0000000000d7", "food_id": "00000000-0000-0000-0000-0000000000f1", "user_food_id": null, "qty": 1, "unit": "g", "grams": 1}],
  "food": {"id": "00000000-0000-0000-0000-0000000000e1", "name": "Mine", "kcal_100g": 1, "protein_100g": 1, "fat_100g": 1, "carbs_100g": 1, "fiber_100g": null, "portions": []}
}'::jsonb)$j$, '42501', 'NOT_OWNER', 'B with A food id -> NOT_OWNER');
-- B cannot reuse A's item id
select throws_ok($j$select public.save_recipe('{
  "recipe": {"id": "00000000-0000-0000-0000-0000000000c5", "name": "Mine", "servings": 2, "cooked_weight_g": null, "oil_answered": true},
  "items": [{"id": "00000000-0000-0000-0000-0000000000d1", "food_id": "00000000-0000-0000-0000-0000000000f1", "user_food_id": null, "qty": 1, "unit": "g", "grams": 1}],
  "food": {"id": "00000000-0000-0000-0000-0000000000e7", "name": "Mine", "kcal_100g": 1, "protein_100g": 1, "fat_100g": 1, "carbs_100g": 1, "fiber_100g": null, "portions": []}
}'::jsonb)$j$, '42501', 'NOT_OWNER', 'B with A item id -> NOT_OWNER');
-- A's rows unchanged after B's failed calls
reset role;
select tests.as_user(:'a');
select is((select name || ':' || servings || ':' || user_food_id from public.recipes where id = '00000000-0000-0000-0000-0000000000c1'),
  'Dal:4:00000000-0000-0000-0000-0000000000e1', 'A recipe unchanged after B attempts');
select is((select name || ':' || recipe_id || ':' || (select count(*) from public.recipe_items) from public.user_foods where id = '00000000-0000-0000-0000-0000000000e1'),
  'Dal (recipe):00000000-0000-0000-0000-0000000000c1:2', 'A user_food and items unchanged after B attempts');
-- anon cannot execute
reset role;
select is(has_function_privilege('anon', 'public.save_recipe(jsonb)', 'execute'), false, 'anon cannot execute save_recipe');

select * from finish();
rollback;
