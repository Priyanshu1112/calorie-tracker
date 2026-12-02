begin;
\ir _helpers.psql
select plan(2);
select has_function('public', 'set_updated_at', 'set_updated_at exists');
select isnt(tests.create_user('a@test.dev'), null, 'create_user returns an id');
select * from finish();
rollback;
