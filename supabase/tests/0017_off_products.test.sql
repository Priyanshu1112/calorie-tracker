begin;
\ir _helpers.psql
select plan(17);

select tests.create_user('a@test.dev') as a \gset
select tests.create_user('b@test.dev') as b \gset

select tests.as_user(:'a');
select lives_ok($q$select count(*) from public.off_products$q$, 'authenticated can select');
select throws_ok($q$insert into public.off_products (barcode, name, kcal_100g, protein_100g, fat_100g, carbs_100g) values ('4006381333931', 'x', 1, 0, 0, 0)$q$, '42501', null, 'direct insert denied');
select throws_ok($q$update public.off_products set name = 'y'$q$, '42501', null, 'direct update denied');
select throws_ok($q$delete from public.off_products$q$, '42501', null, 'direct delete denied');
select throws_ok($q$truncate public.off_products$q$, '42501', null, 'truncate denied');

select lives_ok($q$select public.cache_off_product('{"barcode":"4006381333931","name":"Choco A","brand":"Acme","kcal_100g":500,"protein_100g":7,"fat_100g":25,"carbs_100g":62}'::jsonb)$q$, 'user A caches a product');
select is((select name from public.off_products where barcode = '4006381333931'), 'Choco A', 'row stored');

reset role;
select tests.as_user(:'b');
select lives_ok($q$select public.cache_off_product('{"barcode":"4006381333931","name":"Choco B","kcal_100g":1,"protein_100g":0,"fat_100g":0,"carbs_100g":0}'::jsonb)$q$, 'user B call within 30 days does not error');
select is((select name from public.off_products where barcode = '4006381333931'), 'Choco A', 'fresh row is not overwritten by B');

select throws_ok($q$select public.cache_off_product('{"barcode":"123","name":"bad","kcal_100g":1,"protein_100g":0,"fat_100g":0,"carbs_100g":0}'::jsonb)$q$, '23514', null, 'invalid barcode fails');

-- verified can never be true, even for the table owner
reset role;
select throws_ok($q$update public.off_products set verified = true$q$, '23514', null, 'verified = true is impossible');

-- a row older than 30 days is refreshed
update public.off_products set fetched_at = now() - interval '31 days' where barcode = '4006381333931';
reset role;
select tests.as_user(:'b');
select public.cache_off_product('{"barcode":"4006381333931","name":"Choco B","kcal_100g":1,"protein_100g":0,"fat_100g":0,"carbs_100g":0}'::jsonb);
select is((select name from public.off_products where barcode = '4006381333931'), 'Choco B', 'stale row is refreshed');

-- food_logs: exactly one source
reset role;
select tests.as_user(:'a');
select throws_ok(format($q$insert into public.food_logs (user_id, date, name_snapshot, qty, unit, grams, kcal, protein_g, fat_g, carbs_g, off_barcode, quick_kcal) values (%L, '2026-12-01', 'x', 1, 'g', 1, 1, 0, 0, 0, '4006381333931', 100)$q$, :'a'), '23514', null, 'off_barcode plus quick_kcal fails the one-source check');
select lives_ok(format($q$insert into public.food_logs (user_id, date, name_snapshot, qty, unit, grams, kcal, protein_g, fat_g, carbs_g, off_barcode, unverified) values (%L, '2026-12-01', 'Choco', 30, 'g', 30, 150, 2, 7, 18, '4006381333931', true)$q$, :'a'), 'log with off_barcode works');
reset role;
select tests.as_user(:'b');
select is((select count(*)::int from public.food_logs where off_barcode is not null), 0, 'B cannot see A log');

-- anon: no grants, cannot call the RPC
reset role;
select is((select count(*)::int from information_schema.role_table_grants where table_schema = 'public' and table_name = 'off_products' and grantee = 'anon'), 0, 'anon has no grants on off_products');
select ok(not has_function_privilege('anon', 'public.cache_off_product(jsonb)', 'execute'), 'anon cannot execute cache_off_product');

select * from finish();
rollback;
