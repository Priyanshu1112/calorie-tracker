-- T-30: record where a public food row came from; USDA rows carry their FDC id.
alter table public.foods add column source_type text not null default 'curated' check (source_type in ('curated','usda','off'));
alter table public.foods add column usda_fdc_id int unique;
