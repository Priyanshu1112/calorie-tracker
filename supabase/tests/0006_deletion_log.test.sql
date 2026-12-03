begin;
\ir _helpers.psql
select plan(4);

select tests.create_user('a@test.dev') as a \gset
insert into public.deletion_log (user_hash) values (repeat('a', 64));

select tests.as_user(:'a');
select throws_ok($$select * from public.deletion_log$$, '42501', null, 'authenticated cannot select');
select throws_ok(
  $$insert into public.deletion_log (user_hash) values (repeat('b', 64))$$,
  '42501', null, 'authenticated cannot insert');
select throws_ok($$delete from public.deletion_log$$, '42501', null, 'authenticated cannot delete');

reset role;
select throws_ok(
  $$insert into public.deletion_log (user_hash) values ('not-a-hash')$$,
  '23514', null, 'a non-sha256 hash is rejected');

select * from finish();
rollback;
