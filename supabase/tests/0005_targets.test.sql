begin;
\ir _helpers.psql
select plan(20);

select tests.create_user('a@test.dev') as a \gset
select tests.create_user('b@test.dev') as b \gset

-- profiles for A and B, then adjustments seeded as the service role (postgres)
insert into public.profiles (user_id, dob, sex, height_cm, activity, goal, physique_goal, diet_type, timezone)
values (:'a', '1995-05-05', 'male', 180, 'moderate', 'gain', 'aesthetic', 'nonveg', 'Asia/Kolkata'),
       (:'b', '1995-05-05', 'male', 180, 'moderate', 'gain', 'aesthetic', 'nonveg', 'Asia/Kolkata');

insert into public.targets (user_id, date_from, kcal, protein_g, fat_g, carbs_g, source)
values (:'a', '2026-01-01', 2500, 160, 70, 300, 'formula');

select gen_random_uuid() as pend \gset
select gen_random_uuid() as pend2 \gset
select gen_random_uuid() as done \gset
select gen_random_uuid() as nochg \gset
insert into public.adjustments (id, user_id, week_start, old_kcal, new_kcal, reason, status, inputs) values
  (:'pend', :'a', '2026-01-05', 2500, 2650, 'test', 'pending',
    '{"newMacros":{"protein_g":165,"fat_g":72,"carbs_g":320}}'),
  (:'pend2', :'a', '2026-01-12', 2650, 2550, 'test', 'pending', '{"newMacros":{"protein_g":160,"fat_g":70,"carbs_g":300}}'),
  (:'done', :'a', '2025-12-29', 2400, 2500, 'test', 'dismissed', '{}'),
  (:'nochg', :'a', '2026-01-19', 2550, null, 'test', 'pending', '{}');

-- B: no visibility, no direct writes
select tests.as_user(:'b');
select is((select count(*)::int from public.targets), 0, 'B cannot select A targets');
select is((select count(*)::int from public.adjustments), 0, 'B cannot select A adjustments');
select throws_ok(format($q$insert into public.targets (user_id, date_from, kcal, protein_g, fat_g, carbs_g, source) values (%L, '2026-02-01', 2000, 1, 1, 1, 'manual')$q$, :'b'), '42501', null, 'authenticated cannot insert targets');
select throws_ok(format($q$insert into public.adjustments (user_id, week_start, reason, inputs) values (%L, '2026-02-01', 'x', '{}')$q$, :'b'), '42501', null, 'authenticated cannot insert adjustments');
select throws_ok($q$update public.targets set kcal = 1$q$, '42501', null, 'authenticated cannot update targets');
select throws_ok($q$update public.adjustments set status = 'accepted'$q$, '42501', null, 'authenticated cannot update adjustments');
select throws_ok($q$delete from public.targets$q$, '42501', null, 'authenticated cannot delete targets');
select throws_ok($q$delete from public.adjustments$q$, '42501', null, 'authenticated cannot delete adjustments');
select throws_ok(format($q$select public.respond_adjustment(%L, true)$q$, :'pend'), 'P0002', null, 'B cannot respond to A adjustment');

-- A: own rows
reset role;
select tests.as_user(:'a');
select is((select count(*)::int from public.targets), 1, 'A sees own target');
select is((select count(*)::int from public.adjustments), 4, 'A sees own adjustments');
select throws_ok(format($q$select public.respond_adjustment(%L, true)$q$, :'done'), '22023', null, 'non-pending adjustment is rejected');
select lives_ok(format($q$select public.respond_adjustment(%L, true)$q$, :'pend'), 'A accepts own pending adjustment');
select is((select status from public.adjustments where id = :'pend'), 'accepted', 'adjustment marked accepted');
select is(
  (select (kcal, protein_g, fat_g, carbs_g, source, date_from)::text from public.targets where source = 'adaptive'),
  format('(2650,165,72,320,adaptive,%s)', (now() at time zone 'Asia/Kolkata')::date),
  'accept created adaptive target from newMacros');
select lives_ok(format($q$select public.respond_adjustment(%L, false)$q$, :'pend2'), 'A dismisses own pending adjustment');
select is((select count(*)::int from public.targets), 2, 'dismiss created no target');
select throws_ok(format($q$select public.respond_adjustment(%L, true)$q$, :'nochg'), '23502', null, 'accepting a null new_kcal adjustment errors');
select is((select status from public.adjustments where id = :'nochg'), 'pending', 'failed accept leaves adjustment pending');

-- anon cannot execute
reset role;
set local role anon;
select throws_ok(format($q$select public.respond_adjustment(%L, true)$q$, :'pend'), '42501', null, 'anon cannot execute respond_adjustment');

reset role;
select * from finish();
rollback;
