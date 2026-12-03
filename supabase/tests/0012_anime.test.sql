begin;
\ir _helpers.psql
select plan(12);

select tests.create_user('a@test.dev') as a \gset
select tests.create_user('b@test.dev') as b \gset

select tests.as_user(:'a');
select lives_ok(format($q$insert into public.anime_profiles (user_id) values (%L)$q$, :'a'), 'A inserts anime profile');
select is((select enabled from public.anime_profiles), false, 'default is off');

reset role;
select tests.as_user(:'b');
select is((select count(*)::int from public.anime_profiles), 0, 'B cannot select A row');
with u as (update public.anime_profiles set enabled = true where user_id = :'a' returning 1)
select is((select count(*)::int from u), 0, 'B update affects 0 rows');
with d as (delete from public.anime_profiles where user_id = :'a' returning 1)
select is((select count(*)::int from d), 0, 'B delete affects 0 rows');
select throws_ok(format($q$insert into public.anime_profiles (user_id) values (%L)$q$, :'a'), '42501', null, 'B cannot insert with A user_id');

reset role;
select tests.as_user(:'a');
select is((select count(*)::int from public.anime_profiles), 1, 'A still sees own row');
select throws_ok(format($q$insert into public.anime_profiles (user_id) values (%L)$q$, :'a'), '23505', null, 'second active row fails');
select throws_ok($q$update public.anime_profiles set intensity = 'crazy'$q$, '23514', null, 'intensity crazy rejected');
select throws_ok($q$update public.anime_profiles set skin_tone = 9$q$, '23514', null, 'skin_tone 9 rejected');
select throws_ok($q$update public.anime_profiles set body_waist = 4$q$, '23514', null, 'body_waist 4 rejected');

reset role;
delete from auth.users where id = :'a';
select is((select count(*)::int from public.anime_profiles where user_id = :'a'), 0, 'deleting user cascades the row');

select * from finish();
rollback;
