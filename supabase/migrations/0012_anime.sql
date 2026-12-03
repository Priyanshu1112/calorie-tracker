-- T-40: Anime mode profile (cosmetic, one row per user; default OFF)

create table public.anime_profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  enabled boolean not null default false,
  intensity text not null default 'normal' check (intensity in ('calm','normal','hype')),
  sfx boolean not null default true,
  theme text not null default 'goal' check (theme in ('goal','sunset','ocean','forest','mono')),
  aura_color text not null default 'goal' check (aura_color in ('goal','blue','gold','red','violet','green')),
  outfit text not null default 'tee' check (outfit in ('tee','hoodie','gi','jacket','armor','cape')),
  pose text not null default 'stand' check (pose in ('stand','flex','rest')),
  -- avatar face features (personal data; values only, never a photo)
  skin_tone smallint not null default 4 check (skin_tone between 1 and 8),
  hair_color text not null default 'black' check (hair_color in ('black','dark_brown','brown','auburn','blonde','grey','white','dyed_blue','dyed_pink')),
  hair_length text not null default 'short' check (hair_length in ('bald','buzz','short','medium','long')),
  face_shape text not null default 'oval' check (face_shape in ('oval','round','square','long','heart')),
  beard text not null default 'none' check (beard in ('none','stubble','short','full')),
  glasses boolean not null default false,
  -- body steps (T-42 BodyParams), each -3..3, 0 = starting look
  body_shoulder smallint not null default 0 check (body_shoulder between -3 and 3),
  body_chest smallint not null default 0 check (body_chest between -3 and 3),
  body_arm smallint not null default 0 check (body_arm between -3 and 3),
  body_waist smallint not null default 0 check (body_waist between -3 and 3),
  body_fat smallint not null default 0 check (body_fat between -3 and 3),
  body_week date,
  rank text check (rank in ('E','D','C','B','A','S')),
  rank_week date
);
create unique index anime_profiles_user_uq on public.anime_profiles(user_id) where deleted_at is null;
create trigger anime_profiles_updated_at before update on public.anime_profiles
  for each row execute function public.set_updated_at();

alter table public.anime_profiles enable row level security;
create policy anime_profiles_select on public.anime_profiles for select to authenticated using (user_id = auth.uid());
create policy anime_profiles_insert on public.anime_profiles for insert to authenticated with check (user_id = auth.uid());
create policy anime_profiles_update on public.anime_profiles for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy anime_profiles_delete on public.anime_profiles for delete to authenticated using (user_id = auth.uid());
