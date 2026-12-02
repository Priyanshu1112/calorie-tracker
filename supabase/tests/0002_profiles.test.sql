begin;
\ir _helpers.psql
select plan(14);

select tests.create_user('a@test.dev') as a \gset
select tests.create_user('b@test.dev') as b \gset

select tests.as_user(:'a');
select lives_ok(
  format($q$insert into public.profiles (user_id, dob, sex, height_cm, activity, goal, physique_goal, diet_type)
    values (%L, '1995-05-05', 'male', 180, 'moderate', 'gain', 'aesthetic', 'nonveg')$q$, :'a'),
  'A inserts own profile');

reset role;
select tests.as_user(:'b');
select is((select count(*)::int from public.profiles), 0, 'B cannot select A profile');
with u as (update public.profiles set height_cm = 150 where user_id = :'a' returning 1)
select is((select count(*)::int from u), 0, 'B update affects 0 rows');
with d as (delete from public.profiles where user_id = :'a' returning 1)
select is((select count(*)::int from d), 0, 'B delete affects 0 rows');
select throws_ok(
  format($q$insert into public.profiles (user_id, dob, sex, height_cm, activity, goal, physique_goal, diet_type)
    values (%L, '1995-05-05', 'male', 180, 'moderate', 'gain', 'aesthetic', 'nonveg')$q$, :'a'),
  '42501', null, 'B cannot insert with A user_id');

reset role;
select tests.as_user(:'a');
select is((select count(*)::int from public.profiles), 1, 'A still sees own row');

-- age gate (A's timezone default Asia/Kolkata); tests run as A, update own row
select throws_ok(
  $q$update public.profiles set dob = ((now() at time zone 'Asia/Kolkata')::date - interval '17 years')::date$q$,
  'P0001', 'AGE_UNDER_18', 'DOB 17 years ago is rejected');
select lives_ok(
  $q$update public.profiles set dob = ((now() at time zone 'Asia/Kolkata')::date - interval '18 years')::date$q$,
  'DOB exactly 18 years ago (user tz) is accepted');
select lives_ok(
  $q$update public.profiles set timezone = 'Pacific/Kiritimati',
     dob = ((now() at time zone 'Pacific/Kiritimati')::date - interval '18 years')::date$q$,
  'DOB exactly 18 years ago in another tz is accepted');
select throws_ok(
  $q$update public.profiles set timezone = 'Mars/Olympus'$q$,
  'P0001', 'BAD_TIMEZONE', 'unknown timezone rejected');

select throws_ok($q$update public.profiles set sex = 'other'$q$, '23514', null, 'invalid sex rejected');
select throws_ok($q$update public.profiles set height_cm = 300$q$, '23514', null, 'height 300 rejected');
select throws_ok($q$update public.profiles set height_cm = 119$q$, '23514', null, 'height 119 rejected');

reset role;
select has_function('public', 'profiles_check', 'age trigger function exists');

select * from finish();
rollback;
