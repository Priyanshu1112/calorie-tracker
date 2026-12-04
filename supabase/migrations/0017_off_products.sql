-- T-60: Open Food Facts product cache for barcode scanning.
-- Kept apart from `foods` (PLAN 11.4): Open Food Facts data is ODbL and must stay publishable.
-- Not a user table (no user_id): every signed-in user reads it, nobody writes it directly.
create table public.off_products (
  barcode text primary key check (barcode ~ '^[0-9]{8}$|^[0-9]{13}$'),
  name text not null check (length(name) between 1 and 200),
  brand text check (length(brand) <= 200),
  kcal_100g numeric not null check (kcal_100g between 0 and 900),
  protein_100g numeric not null check (protein_100g >= 0 and protein_100g <= 100),
  fat_100g numeric not null check (fat_100g >= 0 and fat_100g <= 100),
  carbs_100g numeric not null check (carbs_100g >= 0 and carbs_100g <= 100),
  fiber_100g numeric check (fiber_100g >= 0 and fiber_100g <= 100),
  serving_g numeric check (serving_g between 1 and 2000),
  source text not null default 'off' check (source = 'off'),
  verified boolean not null default false check (verified = false),
  fetched_at timestamptz not null default now()
);

alter table public.off_products enable row level security;
create policy off_products_select on public.off_products for select to authenticated using (true);

-- read-only for clients; anon gets nothing; no TRUNCATE
revoke all on public.off_products from anon;
revoke insert, update, delete, truncate, references, trigger on public.off_products from authenticated;

-- Writes only through this function. The table constraints validate every value.
-- A row fetched in the last 30 days is never overwritten (one client cannot replace another's copy).
create function public.cache_off_product(p jsonb) returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  insert into public.off_products
    (barcode, name, brand, kcal_100g, protein_100g, fat_100g, carbs_100g, fiber_100g, serving_g)
  values (
    p->>'barcode',
    p->>'name',
    p->>'brand',
    (p->>'kcal_100g')::numeric,
    (p->>'protein_100g')::numeric,
    (p->>'fat_100g')::numeric,
    (p->>'carbs_100g')::numeric,
    (p->>'fiber_100g')::numeric,
    (p->>'serving_g')::numeric
  )
  on conflict (barcode) do update set
    name = excluded.name,
    brand = excluded.brand,
    kcal_100g = excluded.kcal_100g,
    protein_100g = excluded.protein_100g,
    fat_100g = excluded.fat_100g,
    carbs_100g = excluded.carbs_100g,
    fiber_100g = excluded.fiber_100g,
    serving_g = excluded.serving_g,
    fetched_at = now()
  where public.off_products.fetched_at < now() - interval '30 days';
end $$;
revoke execute on function public.cache_off_product(jsonb) from public, anon;
grant execute on function public.cache_off_product(jsonb) to authenticated;

-- A food log can point at a scanned product (snapshot values are still stored on the log).
alter table public.food_logs add column off_barcode text references public.off_products (barcode);
alter table public.food_logs drop constraint food_logs_check;
alter table public.food_logs add constraint food_logs_one_source check (
  (food_id is not null)::int + (user_food_id is not null)::int
  + (quick_kcal is not null)::int + (off_barcode is not null)::int = 1
);
