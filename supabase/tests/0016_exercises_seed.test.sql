begin;
\ir _helpers.psql
select plan(5);

select is((select count(*)::int from public.exercises), 63, 'seed has 63 exercises');
select is((select harder_id from public.exercises where id = 'push_up'), 'decline_push_up', 'push_up.harder_id = decline_push_up');
select is((select easier_id from public.exercises where id = 'push_up'), 'knee_push_up', 'push_up.easier_id = knee_push_up');
select is((select count(*)::int from public.exercises where source <> 'own'), 0, 'all rows are own-source');
select is((select count(*)::int from public.exercises e where harder_id is not null and not exists (select 1 from public.exercises h where h.id = e.harder_id and h.easier_id = e.id)), 0, 'harder/easier links are mutual');

select * from finish();
rollback;
