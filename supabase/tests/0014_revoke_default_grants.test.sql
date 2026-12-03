begin;
\ir _helpers.psql
select plan(8);

select tests.create_user('a@test.dev') as a \gset
select tests.as_user(:'a');

-- foods: read-only for signed-in users
select lives_ok($q$select count(*) from public.foods$q$, 'authenticated can select foods');
select throws_ok($q$insert into public.foods (name, kcal_100g, protein_100g, carbs_100g, fat_100g, source) values ('x', 1, 0, 0, 0, 'test')$q$, '42501', null, 'authenticated cannot insert foods');
select throws_ok($q$update public.foods set name = 'y'$q$, '42501', null, 'authenticated cannot update foods');
select throws_ok($q$delete from public.foods$q$, '42501', null, 'authenticated cannot delete foods');
select throws_ok($q$truncate public.foods$q$, '42501', null, 'authenticated cannot truncate foods');

-- user tables: no truncate either, but normal use still works
select throws_ok($q$truncate public.weights$q$, '42501', null, 'authenticated cannot truncate weights');
select lives_ok(format($q$insert into public.weights (user_id, date, kg) values (%L, '2026-12-01', 70)$q$, :'a'), 'authenticated can still insert own weight');

reset role;
select is((select count(*)::int from information_schema.role_table_grants where table_schema = 'public' and grantee = 'anon'), 0, 'anon has no table grants in public');

select * from finish();
rollback;
