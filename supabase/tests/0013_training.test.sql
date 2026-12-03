begin;
\ir _helpers.psql
select plan(43);

select tests.create_user('a@test.dev') as a \gset
select tests.create_user('b@test.dev') as b \gset

insert into public.exercises (id, name, primary_muscles, equipment, kind, description)
values ('squat', 'Squat', array['quads','glutes'], 'barbell', 'compound', 'test');

-- A inserts one row in every user table
select tests.as_user(:'a');
select lives_ok(format($q$insert into public.parq_responses (user_id, answers) values (%L, array[false,false,false,true,false,false,false])$q$, :'a'), 'A inserts parq');
select is((select any_yes from public.parq_responses), true, 'any_yes true when one answer is true');
select lives_ok(format($q$insert into public.training_programs (id, user_id, template_id, start_date) values ('00000000-0000-0000-0000-0000000000a1', %L, 'full_body_3', '2026-12-07')$q$, :'a'), 'A inserts program');
select lives_ok(format($q$insert into public.workout_sessions (id, user_id, program_id, date, day_key) values ('00000000-0000-0000-0000-0000000000b1', %L, '00000000-0000-0000-0000-0000000000a1', '2026-12-07', 'day_a')$q$, :'a'), 'A inserts session');
select lives_ok(format($q$insert into public.workout_sets (id, user_id, session_id, exercise_id, set_index, kg, reps) values ('00000000-0000-0000-0000-0000000000c1', %L, '00000000-0000-0000-0000-0000000000b1', 'squat', 1, 60, 8)$q$, :'a'), 'A inserts set');
select lives_ok(format($q$insert into public.training_suggestions (id, user_id, exercise_id, kind, from_kg, to_kg, week_start) values ('00000000-0000-0000-0000-0000000000d1', %L, 'squat', 'load_up', 60, 62.5, '2026-12-07')$q$, :'a'), 'A inserts suggestion');

-- A constraints
select throws_ok(format($q$insert into public.parq_responses (user_id, answers) values (%L, array[false,false,false,false,false,false])$q$, :'a'), '23514', null, 'answers with 6 items fails');
select is((select count(*)::int from public.parq_responses), 1, 'one parq row');
select throws_ok(format($q$insert into public.parq_responses (user_id, answers) values (%L, array[false,false,false,false,false,false,false])$q$, :'a'), '23505', null, 'second active parq fails');
select throws_ok(format($q$insert into public.training_programs (user_id, template_id, start_date) values (%L, 'ppl_6', '2026-12-08')$q$, :'a'), '23505', null, 'second active program fails');
select throws_ok(format($q$insert into public.workout_sets (user_id, session_id, exercise_id, set_index, kg, reps) values (%L, '00000000-0000-0000-0000-0000000000b1', 'squat', 2, 60, 101)$q$, :'a'), '23514', null, 'reps = 101 fails');
select throws_ok(format($q$insert into public.workout_sets (user_id, session_id, exercise_id, set_index, kg, reps) values (%L, '00000000-0000-0000-0000-0000000000b1', 'squat', 1, 60, 5)$q$, :'a'), '23505', null, 'duplicate set_index fails');
select throws_ok(format($q$insert into public.training_programs (user_id, template_id, start_date, active) values (%L, 'bad', '2026-12-08', false)$q$, :'a'), '23514', null, 'bad template_id fails');
select throws_ok(format($q$insert into public.training_suggestions (user_id, exercise_id, kind, week_start) values (%L, 'squat', 'load_up', '2026-12-07')$q$, :'a'), '23505', null, 'duplicate suggestion fails');
select throws_ok(format($q$insert into public.workout_sets (user_id, session_id, exercise_id, set_index, reps) values (%L, '00000000-0000-0000-0000-0000000000b1', 'nope', 3, 5)$q$, :'a'), '23503', null, 'unknown exercise fails');

-- exercises: select ok, insert fails
select is((select count(*)::int from public.exercises where id = 'squat'), 1, 'authenticated can select exercises');
select throws_ok($q$insert into public.exercises (id, name, primary_muscles, equipment, kind, description) values ('x', 'X', array['chest'], 'barbell', 'compound', 'd')$q$, '42501', null, 'authenticated cannot insert exercises');

-- B sees nothing and cannot change A rows
reset role;
select tests.as_user(:'b');
select is((select count(*)::int from public.parq_responses), 0, 'B cannot select parq');
select is((select count(*)::int from public.training_programs), 0, 'B cannot select programs');
select is((select count(*)::int from public.workout_sessions), 0, 'B cannot select sessions');
select is((select count(*)::int from public.workout_sets), 0, 'B cannot select sets');
select is((select count(*)::int from public.training_suggestions), 0, 'B cannot select suggestions');

with u as (update public.parq_responses set doctor_cleared = true returning 1) select is((select count(*)::int from u), 0, 'B update parq 0 rows');
with u as (update public.training_programs set active = false returning 1) select is((select count(*)::int from u), 0, 'B update programs 0 rows');
with u as (update public.workout_sessions set deload = true returning 1) select is((select count(*)::int from u), 0, 'B update sessions 0 rows');
with u as (update public.workout_sets set reps = 1 returning 1) select is((select count(*)::int from u), 0, 'B update sets 0 rows');
with u as (update public.training_suggestions set status = 'accepted' returning 1) select is((select count(*)::int from u), 0, 'B update suggestions 0 rows');

with d as (delete from public.parq_responses returning 1) select is((select count(*)::int from d), 0, 'B delete parq 0 rows');
with d as (delete from public.training_programs returning 1) select is((select count(*)::int from d), 0, 'B delete programs 0 rows');
with d as (delete from public.workout_sessions returning 1) select is((select count(*)::int from d), 0, 'B delete sessions 0 rows');
with d as (delete from public.workout_sets returning 1) select is((select count(*)::int from d), 0, 'B delete sets 0 rows');
with d as (delete from public.training_suggestions returning 1) select is((select count(*)::int from d), 0, 'B delete suggestions 0 rows');

select throws_ok(format($q$insert into public.parq_responses (user_id, answers) values (%L, array[false,false,false,false,false,false,false])$q$, :'a'), '42501', null, 'B cannot insert parq as A');
select throws_ok(format($q$insert into public.training_programs (user_id, template_id, start_date) values (%L, 'ppl_6', '2026-12-08')$q$, :'a'), '42501', null, 'B cannot insert program as A');
select throws_ok(format($q$insert into public.workout_sessions (user_id, program_id, date, day_key) values (%L, '00000000-0000-0000-0000-0000000000a1', '2026-12-08', 'day_a')$q$, :'a'), '42501', null, 'B cannot insert session as A');
select throws_ok(format($q$insert into public.workout_sets (user_id, session_id, exercise_id, set_index, reps) values (%L, '00000000-0000-0000-0000-0000000000b1', 'squat', 5, 5)$q$, :'a'), '42501', null, 'B cannot insert set as A');
select throws_ok(format($q$insert into public.training_suggestions (user_id, kind, week_start) values (%L, 'deload', '2026-12-14')$q$, :'a'), '42501', null, 'B cannot insert suggestion as A');

-- composite FKs: B with own user_id pointing at A's parent
select throws_ok(format($q$insert into public.workout_sessions (user_id, program_id, date, day_key) values (%L, '00000000-0000-0000-0000-0000000000a1', '2026-12-08', 'day_a')$q$, :'b'), '23503', null, 'B session -> A program fails (composite FK)');
select throws_ok(format($q$insert into public.workout_sets (user_id, session_id, exercise_id, set_index, reps) values (%L, '00000000-0000-0000-0000-0000000000b1', 'squat', 5, 5)$q$, :'b'), '23503', null, 'B set -> A session fails (composite FK)');

-- A unchanged
reset role;
select tests.as_user(:'a');
select is((select count(*)::int from public.workout_sets), 1, 'A still has 1 set');
select is((select reps from public.workout_sets), 8::smallint, 'A set unchanged');

-- deleting A cascades everything
reset role;
delete from auth.users where id = :'a';
select is((select count(*)::int from public.parq_responses where user_id = :'a')
        + (select count(*)::int from public.training_programs where user_id = :'a')
        + (select count(*)::int from public.workout_sessions where user_id = :'a')
        + (select count(*)::int from public.workout_sets where user_id = :'a')
        + (select count(*)::int from public.training_suggestions where user_id = :'a'), 0, 'deleting user cascades all 5 tables');
select is((select count(*)::int from public.exercises where id = 'squat'), 1, 'exercises catalogue untouched');

select * from finish();
rollback;
