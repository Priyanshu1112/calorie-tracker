create table public.profiles (
  user_id uuid primary key default auth.uid() references auth.users on delete cascade,
  dob date not null,
  sex text not null check (sex in ('male','female')),
  height_cm numeric(5,1) not null check (height_cm between 120 and 230),
  activity text not null check (activity in ('sedentary','light','moderate','very')),
  goal text not null check (goal in ('gain','lose','maintain')),
  physique_goal text not null check (physique_goal in ('v_taper','aesthetic','mass','strength','lean','athletic','general')),
  diet_type text not null check (diet_type in ('veg','egg','nonveg','jain')),
  allergies text[] not null default '{}',
  timezone text not null default 'Asia/Kolkata',
  waist_cm numeric(5,1),
  safety_flags text[] not null default '{}',
  consent_version text,
  consent_at timestamptz,
  last_active_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();

-- Age gate (18+) and timezone validation. The +1 day is a tolerance for clock/timezone skew.
create function public.profiles_check() returns trigger
language plpgsql set search_path = public, pg_catalog as $$
begin
  if not exists (select 1 from pg_timezone_names where name = new.timezone) then
    raise exception 'BAD_TIMEZONE';
  end if;
  if age(((now() at time zone new.timezone)::date + 1), new.dob) < interval '18 years' then
    raise exception 'AGE_UNDER_18';
  end if;
  return new;
end $$;
revoke execute on function public.profiles_check() from public, anon;

create trigger profiles_check before insert or update on public.profiles
  for each row execute function public.profiles_check();

alter table public.profiles enable row level security;
create policy profiles_select on public.profiles for select to authenticated using (user_id = auth.uid());
create policy profiles_insert on public.profiles for insert to authenticated with check (user_id = auth.uid());
create policy profiles_update on public.profiles for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy profiles_delete on public.profiles for delete to authenticated using (user_id = auth.uid());
