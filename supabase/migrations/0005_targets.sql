-- T-09: targets + adjustments (SELECT-only for clients) + respond_adjustment RPC

create table public.targets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  date_from date not null,
  kcal int not null check (kcal > 0),
  protein_g int not null check (protein_g >= 0),
  fat_g int not null check (fat_g >= 0),
  carbs_g int not null check (carbs_g >= 0),
  source text not null check (source in ('formula', 'adaptive', 'manual')),
  hidden boolean not null default false, -- true when safety-flagged
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index targets_user_date_idx on public.targets(user_id, date_from desc);
create trigger targets_updated_at before update on public.targets
  for each row execute function public.set_updated_at();

create table public.adjustments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  week_start date not null,
  old_kcal int,
  new_kcal int,
  reason text not null,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'dismissed', 'no_change')),
  inputs jsonb not null, -- numbers used, for audit
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index adjustments_user_week_idx on public.adjustments(user_id, week_start desc);
create trigger adjustments_updated_at before update on public.adjustments
  for each row execute function public.set_updated_at();

alter table public.targets enable row level security;
alter table public.adjustments enable row level security;
create policy targets_select on public.targets for select to authenticated using (user_id = auth.uid());
create policy adjustments_select on public.adjustments for select to authenticated using (user_id = auth.uid());

-- Writes only via service role (Edge Functions) or respond_adjustment.
revoke insert, update, delete on public.targets from authenticated, anon;
revoke insert, update, delete on public.adjustments from authenticated, anon;

create function public.respond_adjustment(p_id uuid, p_accept boolean) returns void
language plpgsql security definer set search_path = public as $$
declare
  a public.adjustments;
  tz text;
begin
  if auth.uid() is null then
    raise exception 'not authenticated' using errcode = '42501';
  end if;
  select * into a from public.adjustments
    where id = p_id and user_id = auth.uid() and deleted_at is null for update;
  if not found then
    raise exception 'adjustment not found' using errcode = 'P0002';
  end if;
  if a.status <> 'pending' then
    raise exception 'adjustment is not pending' using errcode = '22023';
  end if;
  if not p_accept then
    update public.adjustments set status = 'dismissed' where id = a.id;
    return;
  end if;
  select timezone into tz from public.profiles where user_id = auth.uid();
  if tz is null then
    raise exception 'profile not found' using errcode = 'P0002';
  end if;
  update public.adjustments set status = 'accepted' where id = a.id;
  insert into public.targets (user_id, date_from, kcal, protein_g, fat_g, carbs_g, source)
  values (
    auth.uid(),
    (now() at time zone tz)::date,
    a.new_kcal,
    (a.inputs->'newMacros'->>'protein_g')::int,
    (a.inputs->'newMacros'->>'fat_g')::int,
    (a.inputs->'newMacros'->>'carbs_g')::int,
    'adaptive'
  );
end $$;
revoke execute on function public.respond_adjustment(uuid, boolean) from public, anon;
grant execute on function public.respond_adjustment(uuid, boolean) to authenticated;
