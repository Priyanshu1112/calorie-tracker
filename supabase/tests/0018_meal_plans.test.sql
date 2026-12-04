begin;
\ir _helpers.psql
select plan(27);

select tests.create_user('a@test.dev') as a \gset
select tests.create_user('b@test.dev') as b \gset

insert into public.foods (id, name, kcal_100g, protein_100g, fat_100g, carbs_100g, source, verified)
values ('00000000-0000-0000-0000-0000000000f1', 'Toor dal', 343, 22, 1.5, 62, 'test', true);

select tests.as_user(:'a');
insert into public.meal_plans (id, week_start, target_kcal, target_protein_g, target_fat_g, target_carbs_g, diet_type)
values ('00000000-0000-0000-0000-0000000000a1', '2026-12-07', 2000, 120, 60, 250, 'veg');
insert into public.user_foods (id, name, kcal_100g, protein_100g, fat_100g, carbs_100g)
values ('00000000-0000-0000-0000-0000000000e1', 'My roti', 300, 9, 5, 55);
insert into public.recipes (id, name, servings) values ('00000000-0000-0000-0000-0000000000c1', 'Dal', 2);
insert into public.meal_plan_items (id, plan_id, day_index, meal, food_id, name_snapshot, qty, unit, grams, kcal, protein_g, fat_g, carbs_g)
values ('00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-0000000000a1', 0, 'lunch', '00000000-0000-0000-0000-0000000000f1', 'Toor dal', 1, 'katori', 150, 515, 33, 2, 93);
select is((select count(*)::int from public.meal_plans), 1, 'A has 1 plan');
select is((select count(*)::int from public.meal_plan_items), 1, 'A has 1 item');
select lives_ok($q$insert into public.meal_plan_items (plan_id, day_index, meal, user_food_id, name_snapshot, qty, unit, grams, kcal, protein_g, fat_g, carbs_g) values ('00000000-0000-0000-0000-0000000000a1', 1, 'snacks', '00000000-0000-0000-0000-0000000000e1', 'My roti', 1, 'roti', 40, 120, 4, 2, 22)$q$, 'item with own user_food works');
select lives_ok($q$insert into public.meal_plan_items (plan_id, day_index, meal, recipe_id, name_snapshot, qty, unit, grams, kcal, protein_g, fat_g, carbs_g) values ('00000000-0000-0000-0000-0000000000a1', 1, 'dinner', '00000000-0000-0000-0000-0000000000c1', 'Dal', 1, 'serving', 200, 200, 9, 5, 30)$q$, 'item with own recipe works');

-- constraints
select throws_ok($q$insert into public.meal_plan_items (plan_id, day_index, meal, name_snapshot, qty, unit, grams, kcal, protein_g, fat_g, carbs_g) values ('00000000-0000-0000-0000-0000000000a1', 1, 'dinner', 'x', 1, 'g', 1, 1, 0, 0, 0)$q$, '23514', null, 'item with no food source fails');
select throws_ok($q$insert into public.meal_plan_items (plan_id, day_index, meal, food_id, recipe_id, name_snapshot, qty, unit, grams, kcal, protein_g, fat_g, carbs_g) values ('00000000-0000-0000-0000-0000000000a1', 1, 'dinner', '00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-0000000000c1', 'x', 1, 'g', 1, 1, 0, 0, 0)$q$, '23514', null, 'item with two food sources fails');
select throws_ok($q$insert into public.meal_plan_items (plan_id, day_index, meal, food_id, name_snapshot, qty, unit, grams, kcal, protein_g, fat_g, carbs_g) values ('00000000-0000-0000-0000-0000000000a1', 7, 'dinner', '00000000-0000-0000-0000-0000000000f1', 'x', 1, 'g', 1, 1, 0, 0, 0)$q$, '23514', null, 'day_index 7 fails');
select throws_ok($q$insert into public.meal_plan_items (plan_id, day_index, meal, food_id, name_snapshot, qty, unit, grams, kcal, protein_g, fat_g, carbs_g) values ('00000000-0000-0000-0000-0000000000a1', 1, 'brunch', '00000000-0000-0000-0000-0000000000f1', 'x', 1, 'g', 1, 1, 0, 0, 0)$q$, '23514', null, 'unknown meal fails');
select throws_ok($q$insert into public.meal_plans (week_start, target_kcal, target_protein_g, target_fat_g, target_carbs_g, diet_type) values ('2026-12-07', 1, 1, 1, 1, 'veg')$q$, '23505', null, 'second live plan for the same week fails');
select throws_ok($q$insert into public.meal_plans (week_start, target_kcal, target_protein_g, target_fat_g, target_carbs_g, diet_type) values ('2026-12-14', 1, 1, 1, 1, 'vegan')$q$, '23514', null, 'unknown diet_type fails');
select lives_ok($q$update public.meal_plans set deleted_at = now() where id = '00000000-0000-0000-0000-0000000000a1'$q$, 'soft-deleting a plan works');
select lives_ok($q$insert into public.meal_plans (week_start, target_kcal, target_protein_g, target_fat_g, target_carbs_g, diet_type) values ('2026-12-07', 2000, 120, 60, 250, 'veg')$q$, 'a new plan for that week works after the soft delete');

-- grants
select throws_ok($q$truncate public.meal_plans$q$, '42501', null, 'authenticated cannot truncate meal_plans');
select throws_ok($q$truncate public.meal_plan_items$q$, '42501', null, 'authenticated cannot truncate meal_plan_items');
select is((select count(*)::int from information_schema.role_table_grants where table_schema = 'public' and grantee = 'anon' and table_name in ('meal_plans','meal_plan_items')), 0, 'anon has no grants on the plan tables');

-- B cannot see or touch A rows
reset role;
select tests.as_user(:'b');
select is((select count(*)::int from public.meal_plans), 0, 'B cannot select A plans');
select is((select count(*)::int from public.meal_plan_items), 0, 'B cannot select A items');
with u as (update public.meal_plans set target_kcal = 1 returning 1) select is((select count(*)::int from u), 0, 'B update plans affects 0 rows');
with u as (update public.meal_plan_items set qty = 9 returning 1) select is((select count(*)::int from u), 0, 'B update items affects 0 rows');
with d as (delete from public.meal_plans returning 1) select is((select count(*)::int from d), 0, 'B delete plans affects 0 rows');
with d as (delete from public.meal_plan_items returning 1) select is((select count(*)::int from d), 0, 'B delete items affects 0 rows');
select throws_ok(format($q$insert into public.meal_plans (user_id, week_start, target_kcal, target_protein_g, target_fat_g, target_carbs_g, diet_type) values (%L, '2026-12-21', 1, 1, 1, 1, 'veg')$q$, :'a'), '42501', null, 'B cannot insert plans as A');
select throws_ok(format($q$insert into public.meal_plan_items (user_id, plan_id, day_index, meal, food_id, name_snapshot, qty, unit, grams, kcal, protein_g, fat_g, carbs_g) values (%L, '00000000-0000-0000-0000-0000000000a1', 0, 'lunch', '00000000-0000-0000-0000-0000000000f1', 'x', 1, 'g', 1, 1, 0, 0, 0)$q$, :'a'), '42501', null, 'B cannot insert items as A');

-- composite FKs: B with own user_id pointing at A's parents
select throws_ok(format($q$insert into public.meal_plan_items (user_id, plan_id, day_index, meal, food_id, name_snapshot, qty, unit, grams, kcal, protein_g, fat_g, carbs_g) values (%L, '00000000-0000-0000-0000-0000000000a1', 0, 'lunch', '00000000-0000-0000-0000-0000000000f1', 'x', 1, 'g', 1, 1, 0, 0, 0)$q$, :'b'), '23503', null, 'B item -> A plan fails (composite FK)');
insert into public.meal_plans (id, week_start, target_kcal, target_protein_g, target_fat_g, target_carbs_g, diet_type)
values ('00000000-0000-0000-0000-0000000000a2', '2026-12-07', 1800, 100, 50, 220, 'veg');
select throws_ok(format($q$insert into public.meal_plan_items (user_id, plan_id, day_index, meal, user_food_id, name_snapshot, qty, unit, grams, kcal, protein_g, fat_g, carbs_g) values (%L, '00000000-0000-0000-0000-0000000000a2', 0, 'lunch', '00000000-0000-0000-0000-0000000000e1', 'x', 1, 'g', 1, 1, 0, 0, 0)$q$, :'b'), '23503', null, 'B item -> A user_food fails (composite FK)');
select throws_ok(format($q$insert into public.meal_plan_items (user_id, plan_id, day_index, meal, recipe_id, name_snapshot, qty, unit, grams, kcal, protein_g, fat_g, carbs_g) values (%L, '00000000-0000-0000-0000-0000000000a2', 0, 'lunch', '00000000-0000-0000-0000-0000000000c1', 'x', 1, 'g', 1, 1, 0, 0, 0)$q$, :'b'), '23503', null, 'B item -> A recipe fails (composite FK)');

-- deleting A cascades both tables
reset role;
delete from auth.users where id = :'a';
select is((select count(*)::int from public.meal_plans where user_id = :'a')
        + (select count(*)::int from public.meal_plan_items where user_id = :'a'), 0, 'deleting user cascades both plan tables');

select * from finish();
rollback;
