begin;
\ir _helpers.psql
select plan(3);

select tests.create_user('h@test.dev') as h \gset

select lives_ok(
  format($$insert into public.targets (user_id, date_from, kcal, protein_g, fat_g, carbs_g, source, hidden)
           values (%L, '2026-01-01', null, null, null, null, 'formula', true)$$, :'h'),
  'hidden row with null numbers is allowed');

select throws_ok(
  format($$insert into public.targets (user_id, date_from, kcal, protein_g, fat_g, carbs_g, source, hidden)
           values (%L, '2026-01-02', null, 160, 70, 300, 'formula', false)$$, :'h'),
  '23514', null, 'non-hidden row with null kcal fails');

select throws_ok(
  format($$insert into public.targets (user_id, date_from, kcal, protein_g, fat_g, carbs_g, source, hidden)
           values (%L, '2026-01-03', 2500, null, null, null, 'formula', true)$$, :'h'),
  '23514', null, 'hidden row with a kcal fails');

select * from finish();
rollback;
