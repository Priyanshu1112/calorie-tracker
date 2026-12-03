begin;
\ir _helpers.psql
select plan(6);

select tests.create_user('a@test.dev') as a \gset

insert into public.foods (id, name, kcal_100g, protein_100g, fat_100g, carbs_100g, source)
values ('00000000-0000-0000-0000-0000000000f1', 'Paneer', 265, 18, 20, 1.2, 'test');
insert into public.foods (id, name, kcal_100g, protein_100g, fat_100g, carbs_100g, source, source_type, usda_fdc_id)
values ('00000000-0000-0000-0000-0000000000f2', 'Potato', 77, 2, 0.1, 17, 'USDA test', 'usda', 999999001);

select is((select source_type from public.foods where id = '00000000-0000-0000-0000-0000000000f1'), 'curated', 'source_type defaults to curated');
select is((select usda_fdc_id from public.foods where id = '00000000-0000-0000-0000-0000000000f1'), null, 'usda_fdc_id defaults to null');
select throws_ok($q$insert into public.foods (name, kcal_100g, protein_100g, fat_100g, carbs_100g, source, source_type) values ('X', 1, 1, 1, 1, 't', 'bogus')$q$,
  '23514', null, 'source_type check rejects unknown values');
select throws_ok($q$insert into public.foods (name, kcal_100g, protein_100g, fat_100g, carbs_100g, source, source_type, usda_fdc_id) values ('Y', 1, 1, 1, 1, 't', 'usda', 999999001)$q$,
  '23505', null, 'usda_fdc_id is unique');

select tests.as_user(:'a');
select is((select source_type from public.foods where id = '00000000-0000-0000-0000-0000000000f2'), 'usda', 'authenticated can read source_type');
with u as (update public.foods set source_type = 'curated' returning 1) select is((select count(*)::int from u), 0, 'authenticated cannot update foods');

select * from finish();
rollback;
