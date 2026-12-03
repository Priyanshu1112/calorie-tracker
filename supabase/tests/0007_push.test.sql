begin;
\ir _helpers.psql
select plan(10);

select tests.create_user('a@test.dev') as a \gset
select tests.create_user('b@test.dev') as b \gset

select tests.as_user(:'a');
select lives_ok($q$insert into public.push_subscriptions (id, endpoint, p256dh, auth) values ('00000000-0000-0000-0000-0000000000a1', 'https://push.example/a', 'k', 'a')$q$, 'A inserts subscription');
select is((select count(*)::int from public.push_subscriptions), 1, 'A sees own row');
select is((select remind_at::text from public.push_subscriptions), '20:00:00', 'remind_at defaults to 20:00');

reset role;
select tests.as_user(:'b');
select is((select count(*)::int from public.push_subscriptions), 0, 'B sees no rows of A');
with u as (update public.push_subscriptions set remind_at = '06:00' returning 1) select is((select count(*)::int from u), 0, 'B cannot update A row');
with d as (delete from public.push_subscriptions returning 1) select is((select count(*)::int from d), 0, 'B cannot delete A row');
select throws_ok(format($q$insert into public.push_subscriptions (user_id, endpoint, p256dh, auth) values (%L, 'https://push.example/x', 'k', 'a')$q$, :'a'),
  '42501', null, 'B cannot insert with A user_id');

reset role;
select tests.as_user(:'a');
select throws_ok($q$insert into public.push_subscriptions (endpoint, p256dh, auth) values ('https://push.example/a', 'k', 'a')$q$,
  '23505', null, 'active endpoint is unique');
update public.push_subscriptions set deleted_at = now();
select lives_ok($q$insert into public.push_subscriptions (endpoint, p256dh, auth) values ('https://push.example/a', 'k', 'a')$q$, 'endpoint reusable after soft delete');

reset role;
select is((select count(*)::int from cron.job where jobname = 'send-reminders'), 1, 'cron job scheduled');

select * from finish();
rollback;
