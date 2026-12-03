begin;
\ir _helpers.psql
select plan(8);

select tests.create_user('a@test.dev') as a \gset

select has_column('public', 'profiles', 'inactivity_notice_at', 'profiles.inactivity_notice_at exists');

insert into public.weights (user_id, date, kg, deleted_at) values
  (:'a', '2026-01-01', 70, now() - interval '31 days'),
  (:'a', '2026-01-02', 70, now() - interval '29 days'),
  (:'a', '2026-01-03', 70, null);
insert into public.measurements (user_id, date, waist_cm, deleted_at) values
  (:'a', '2026-01-01', 80, now() - interval '31 days'),
  (:'a', '2026-01-02', 80, now() - interval '29 days');

select lives_ok($$select public.purge_soft_deleted()$$, 'purge runs as owner');
select is((select count(*)::int from public.weights where date = '2026-01-01'), 0, 'weight soft-deleted 31 days ago is removed');
select is((select count(*)::int from public.weights where date = '2026-01-02'), 1, 'weight soft-deleted 29 days ago stays');
select is((select count(*)::int from public.weights where date = '2026-01-03'), 1, 'active weight stays');
select is((select count(*)::int from public.measurements), 1, 'measurements purged by the same rule');

select tests.as_user(:'a');
select throws_ok($$select public.purge_soft_deleted()$$, '42501', null, 'authenticated cannot execute purge');

reset role;
select is((select count(*)::int from cron.job where jobname in ('purge-soft-deleted', 'inactivity')), 2, 'both cron jobs scheduled');

select * from finish();
rollback;
