begin;
\ir _helpers.psql
select plan(41);

select tests.create_user('a@test.dev') as a \gset
select tests.create_user('b@test.dev') as b \gset

insert into public.foods (id, name, kcal_100g, protein_100g, fat_100g, carbs_100g, source, verified)
values ('00000000-0000-0000-0000-0000000000f1', 'Zqxvtest', 265, 18, 20, 1.2, 'test', true);

-- public foods: read only
select tests.as_user(:'a');
select is((select count(*)::int from public.foods where name = 'Zqxvtest'), 1, 'authenticated can select foods');
select throws_ok($q$insert into public.foods (name, kcal_100g, protein_100g, fat_100g, carbs_100g, source) values ('X', 1, 1, 1, 1, 't')$q$,
  '42501', null, 'authenticated cannot insert foods');
with u as (update public.foods set name = 'Hacked' returning 1) select is((select count(*)::int from u), 0, 'authenticated cannot update foods');
with d as (delete from public.foods returning 1) select is((select count(*)::int from d), 0, 'authenticated cannot delete foods');
reset role;
select is((select count(*)::int from public.foods where search @@ to_tsquery('simple', 'zqxvtest')), 1, 'search tsvector matches name');

-- A creates rows
select tests.as_user(:'a');
select lives_ok($q$insert into public.user_foods (id, name, kcal_100g, protein_100g, fat_100g, carbs_100g) values ('00000000-0000-0000-0000-0000000000a1', 'My dal', 120, 8, 3, 15)$q$, 'A inserts user_food');
select lives_ok($q$insert into public.food_logs (id, date, meal, user_food_id, name_snapshot, qty, unit, grams, kcal, protein_g, fat_g, carbs_g)
  values ('00000000-0000-0000-0000-0000000000a2', '2026-01-01', 'lunch', '00000000-0000-0000-0000-0000000000a1', 'My dal', 1, 'bowl', 200, 240, 16, 6, 30)$q$, 'A inserts food_log');
select lives_ok($q$insert into public.day_status (id, date, complete) values ('00000000-0000-0000-0000-0000000000a3', '2026-01-01', true)$q$, 'A inserts day_status');
select lives_ok($q$insert into public.meal_templates (id, name) values ('00000000-0000-0000-0000-0000000000a4', 'Usual')$q$, 'A inserts meal_template');
select lives_ok($q$insert into public.meal_template_items (id, template_id, user_food_id, qty, unit, grams)
  values ('00000000-0000-0000-0000-0000000000a5', '00000000-0000-0000-0000-0000000000a4', '00000000-0000-0000-0000-0000000000a1', 1, 'bowl', 200)$q$, 'A inserts template item');

-- B cannot see or touch A rows
reset role;
select tests.as_user(:'b');

select is((select count(*)::int from public.user_foods), 0, 'B cannot select A user_foods');
with u as (update public.user_foods set name = 'x' returning 1) select is((select count(*)::int from u), 0, 'B update user_foods affects 0 rows');
with d as (delete from public.user_foods returning 1) select is((select count(*)::int from d), 0, 'B delete user_foods affects 0 rows');
select throws_ok(format($q$insert into public.user_foods (user_id, name, kcal_100g, protein_100g, fat_100g, carbs_100g) values (%L, 'Z',1,1,1,1)$q$, :'a'), '42501', null, 'B cannot insert user_foods with A user_id');
select is((select count(*)::int from public.food_logs), 0, 'B cannot select A food_logs');
with u as (update public.food_logs set qty = 9 returning 1) select is((select count(*)::int from u), 0, 'B update food_logs affects 0 rows');
with d as (delete from public.food_logs returning 1) select is((select count(*)::int from d), 0, 'B delete food_logs affects 0 rows');
select throws_ok(format($q$insert into public.food_logs (user_id, date, quick_kcal, name_snapshot, qty, unit, grams, kcal, protein_g, fat_g, carbs_g) values (%L, '2026-01-01', 100, 'q', 1, 'g', 1, 1, 1, 1, 1)$q$, :'a'), '42501', null, 'B cannot insert food_logs with A user_id');
select is((select count(*)::int from public.day_status), 0, 'B cannot select A day_status');
with u as (update public.day_status set complete = false returning 1) select is((select count(*)::int from u), 0, 'B update day_status affects 0 rows');
with d as (delete from public.day_status returning 1) select is((select count(*)::int from d), 0, 'B delete day_status affects 0 rows');
select throws_ok(format($q$insert into public.day_status (user_id, date) values (%L, '2026-01-02')$q$, :'a'), '42501', null, 'B cannot insert day_status with A user_id');
select is((select count(*)::int from public.meal_templates), 0, 'B cannot select A meal_templates');
with u as (update public.meal_templates set name = 'x' returning 1) select is((select count(*)::int from u), 0, 'B update meal_templates affects 0 rows');
with d as (delete from public.meal_templates returning 1) select is((select count(*)::int from d), 0, 'B delete meal_templates affects 0 rows');
select throws_ok(format($q$insert into public.meal_templates (user_id, name) values (%L, 'Z')$q$, :'a'), '42501', null, 'B cannot insert meal_templates with A user_id');
select is((select count(*)::int from public.meal_template_items), 0, 'B cannot select A meal_template_items');
with u as (update public.meal_template_items set qty = 9 returning 1) select is((select count(*)::int from u), 0, 'B update meal_template_items affects 0 rows');
with d as (delete from public.meal_template_items returning 1) select is((select count(*)::int from d), 0, 'B delete meal_template_items affects 0 rows');
select throws_ok(format($q$insert into public.meal_template_items (user_id, template_id, food_id, qty, unit, grams) values (%L, '00000000-0000-0000-0000-0000000000a4', '00000000-0000-0000-0000-0000000000f1', 1, 'g', 1)$q$, :'a'), '42501', null, 'B cannot insert meal_template_items with A user_id');

-- constraints and ownership of references (A)
reset role;
select tests.as_user(:'b');
select throws_ok($q$insert into public.food_logs (date, user_food_id, name_snapshot, qty, unit, grams, kcal, protein_g, fat_g, carbs_g)
  values ('2026-01-01', '00000000-0000-0000-0000-0000000000a1', 'x', 1, 'g', 1, 1, 1, 1, 1)$q$, '23503', null, 'B cannot log against A user_food');
select throws_ok($q$insert into public.meal_template_items (template_id, food_id, qty, unit, grams)
  values ('00000000-0000-0000-0000-0000000000a4', '00000000-0000-0000-0000-0000000000f1', 1, 'g', 1)$q$, '23503', null, 'B cannot add item to A template');
select lives_ok($q$insert into public.meal_templates (id, name) values ('00000000-0000-0000-0000-0000000000b4', 'B tpl')$q$, 'B inserts own template');
select throws_ok($q$insert into public.meal_template_items (template_id, user_food_id, qty, unit, grams)
  values ('00000000-0000-0000-0000-0000000000b4', '00000000-0000-0000-0000-0000000000a1', 1, 'g', 1)$q$, '23503', null, 'B template item cannot use A user_food');
select throws_ok($q$insert into public.food_logs (date, food_id, quick_kcal, name_snapshot, qty, unit, grams, kcal, protein_g, fat_g, carbs_g)
  values ('2026-01-01', '00000000-0000-0000-0000-0000000000f1', 100, 'x', 1, 'g', 1, 1, 1, 1, 1)$q$, '23514', null, 'two sources in one log rejected');
select throws_ok($q$insert into public.food_logs (date, name_snapshot, qty, unit, grams, kcal, protein_g, fat_g, carbs_g)
  values ('2026-01-01', 'x', 1, 'g', 1, 1, 1, 1, 1)$q$, '23514', null, 'log with no source rejected');
select throws_ok($q$insert into public.food_logs (date, quick_kcal, name_snapshot, qty, unit, grams, kcal, protein_g, fat_g, carbs_g)
  values ('2026-01-01', 5001, 'x', 1, 'g', 1, 1, 1, 1, 1)$q$, '23514', null, 'quick_kcal 5001 rejected');
select throws_ok($q$insert into public.user_foods (name, kcal_100g, protein_100g, fat_100g, carbs_100g) values ('Big', 901, 1, 1, 1)$q$, '23514', null, 'kcal_100g 901 rejected');

reset role;
select tests.as_user(:'a');
select throws_ok($q$insert into public.day_status (date) values ('2026-01-01')$q$, '23505', null, 'duplicate day_status rejected');
select is((select count(*)::int from public.food_logs), 1, 'A still sees own log');

reset role;
select is((select count(*)::int from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity), 0, 'every public table has RLS on');

select * from finish();
rollback;
