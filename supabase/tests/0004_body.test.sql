begin;
\ir _helpers.psql
select plan(20);

select tests.create_user('a@test.dev') as a \gset
select tests.create_user('b@test.dev') as b \gset

select tests.as_user(:'a');
select lives_ok(format($q$insert into public.weights (user_id, date, kg) values (%L, '2026-01-01', 80)$q$, :'a'), 'A inserts weight');
select lives_ok(format($q$insert into public.measurements (user_id, date, waist_cm) values (%L, '2026-01-01', 85)$q$, :'a'), 'A inserts measurement');

reset role;
select tests.as_user(:'b');
select is((select count(*)::int from public.weights), 0, 'B cannot select A weights');
with u as (update public.weights set kg = 70 where user_id = :'a' returning 1)
select is((select count(*)::int from u), 0, 'B weight update affects 0 rows');
with d as (delete from public.weights where user_id = :'a' returning 1)
select is((select count(*)::int from d), 0, 'B weight delete affects 0 rows');
select throws_ok(format($q$insert into public.weights (user_id, date, kg) values (%L, '2026-01-02', 80)$q$, :'a'), '42501', null, 'B cannot insert weight with A user_id');

select is((select count(*)::int from public.measurements), 0, 'B cannot select A measurements');
with u as (update public.measurements set waist_cm = 70 where user_id = :'a' returning 1)
select is((select count(*)::int from u), 0, 'B measurement update affects 0 rows');
with d as (delete from public.measurements where user_id = :'a' returning 1)
select is((select count(*)::int from d), 0, 'B measurement delete affects 0 rows');
select throws_ok(format($q$insert into public.measurements (user_id, date, waist_cm) values (%L, '2026-01-02', 80)$q$, :'a'), '42501', null, 'B cannot insert measurement with A user_id');

reset role;
select tests.as_user(:'a');
select is((select count(*)::int from public.weights), 1, 'A still sees own weight');
select is((select count(*)::int from public.measurements), 1, 'A still sees own measurement');

select throws_ok(format($q$insert into public.weights (user_id, date, kg) values (%L, '2026-01-01', 81)$q$, :'a'), '23505', null, 'duplicate active weight date fails');
select throws_ok(format($q$insert into public.measurements (user_id, date, waist_cm) values (%L, '2026-01-01', 86)$q$, :'a'), '23505', null, 'duplicate active measurement date fails');

update public.weights set deleted_at = now() where date = '2026-01-01';
select lives_ok(format($q$insert into public.weights (user_id, date, kg) values (%L, '2026-01-01', 82)$q$, :'a'), 'weight re-insert after soft delete works');
update public.measurements set deleted_at = now() where date = '2026-01-01';
select lives_ok(format($q$insert into public.measurements (user_id, date, waist_cm) values (%L, '2026-01-01', 87)$q$, :'a'), 'measurement re-insert after soft delete works');

select throws_ok(format($q$insert into public.weights (user_id, date, kg) values (%L, '2026-02-01', 24)$q$, :'a'), '23514', null, 'weight 24 kg rejected');
select throws_ok(format($q$insert into public.weights (user_id, date, kg) values (%L, '2026-02-01', 301)$q$, :'a'), '23514', null, 'weight 301 kg rejected');
select throws_ok(format($q$insert into public.measurements (user_id, date, arm_cm) values (%L, '2026-02-01', 19)$q$, :'a'), '23514', null, 'measurement 19 cm rejected');
select lives_ok(format($q$insert into public.measurements (user_id, date, chest_cm) values (%L, '2026-02-01', 100)$q$, :'a'), 'other measurement columns nullable');

reset role;
select * from finish();
rollback;
