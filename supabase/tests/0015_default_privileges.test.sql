begin;
\ir _helpers.psql
select plan(4);

-- A table created from now on must not hand out truncate to clients or anything to anon.
create table public.zz_future_table (id int primary key);

select is((select count(*)::int from information_schema.role_table_grants
  where table_schema = 'public' and table_name = 'zz_future_table' and grantee in ('anon', 'authenticated')
    and privilege_type in ('TRUNCATE', 'REFERENCES', 'TRIGGER')), 0, 'new table: no truncate/references/trigger for clients');
select is((select count(*)::int from information_schema.role_table_grants
  where table_schema = 'public' and table_name = 'zz_future_table' and grantee = 'anon'), 0, 'new table: anon has no grants');
select is((select count(*)::int from information_schema.role_table_grants
  where table_schema = 'public' and table_name = 'zz_future_table' and grantee = 'authenticated'
    and privilege_type in ('SELECT', 'INSERT', 'UPDATE', 'DELETE')), 4, 'new table: authenticated keeps CRUD (RLS applies)');
select is((select count(*)::int from information_schema.role_table_grants
  where table_schema = 'public' and grantee = 'anon'), 0, 'anon has no table grants in public');

select * from finish();
rollback;
