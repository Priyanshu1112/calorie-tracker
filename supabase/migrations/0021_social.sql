-- T-67a: social profiles. Public or anonymous mode (default anonymous, public is opt-in with
-- consent v6), self-declared roles that are NEVER verified here (T-68 sets role_verified later),
-- follow / unfollow and people search. No user id is exposed for anonymous or banned users.

-- ---------------------------------------------------------------------------------------------
-- public_profiles: new columns
-- ---------------------------------------------------------------------------------------------
alter table public.public_profiles
  add column mode text not null default 'anonymous' check (mode in ('public', 'anonymous')),
  add column role text not null default 'user'
    check (role in ('user', 'trainer', 'gym_owner', 'dietitian', 'physiotherapist')),
  add column role_verified boolean not null default false,
  add column bio text check (char_length(bio) <= 160),
  add column public_consent_at timestamptz,
  add constraint public_profiles_consent_chk check (mode = 'anonymous' or public_consent_at is not null);

-- Word filter now also covers the bio; empty bio is stored as null.
create or replace function public.public_profiles_check() returns trigger
language plpgsql set search_path = public as $$
begin
  if public.is_banned(new.user_id) then raise exception 'BANNED'; end if;
  -- Trim and collapse whitespace so padding cannot dodge the unique lower(display_name) index.
  new.display_name := btrim(regexp_replace(new.display_name, '\s+', ' ', 'g'));
  if public.has_blocked_word(new.display_name) then raise exception 'BLOCKED_WORD'; end if;
  new.bio := nullif(btrim(coalesce(new.bio, '')), '');
  if new.bio is not null and public.has_blocked_word(new.bio) then raise exception 'BLOCKED_WORD'; end if;
  return new;
end $$;

-- Public mode needs consent v6 (compared numerically) and records when it was given. The client
-- cannot write public_consent_at or role_verified (column grants below); this trigger owns them.
create function public.public_profiles_mode() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_consent text;
begin
  if new.mode = 'public' then
    if tg_op = 'INSERT' or old.mode <> 'public' then
      select consent_version into v_consent from public.profiles where user_id = new.user_id;
      if not public.consent_at_least(v_consent, '2026-12-v6') then
        raise exception 'CONSENT_REQUIRED';
      end if;
      new.public_consent_at := now();
    else
      new.public_consent_at := old.public_consent_at;
    end if;
  else
    new.public_consent_at := null;
  end if;
  return new;
end $$;
revoke execute on function public.public_profiles_mode() from public, anon, authenticated;
-- fires after public_profiles_check (alphabetical order) and before the CHECK constraints
create trigger public_profiles_mode before insert or update on public.public_profiles
  for each row execute function public.public_profiles_mode();

-- Anonymous profiles are visible to their owner only.
drop policy public_profiles_select on public.public_profiles;
create policy public_profiles_select on public.public_profiles for select to authenticated
  using (user_id = auth.uid() or (mode = 'public' and not public.is_banned(user_id)));

-- role_verified, public_consent_at and the timestamps are never client-writable: a table-level
-- UPDATE/INSERT grant would override a column revoke, so drop it and grant the safe columns.
revoke update, insert on public.public_profiles from authenticated;
grant insert (user_id, display_name, mode, role, bio) on public.public_profiles to authenticated;
grant update (display_name, mode, role, bio) on public.public_profiles to authenticated;

-- ---------------------------------------------------------------------------------------------
-- follows
-- ---------------------------------------------------------------------------------------------
create table public.follows (
  follower_id uuid not null default auth.uid() references auth.users on delete cascade,
  followee_id uuid not null references auth.users on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, followee_id),
  check (follower_id <> followee_id)
);
create index follows_followee_idx on public.follows (followee_id);

-- At most 100 new follows per user per 24 h. Counted on follow_log, not on follows, so that
-- unfollow + refollow cannot reset the limit. follow_log is internal bookkeeping: RLS on, no
-- policies, no client grants (a two-user check is in the pgTAP file); rows cascade on user delete.
create table public.follow_log (
  follower_id uuid not null references auth.users on delete cascade,
  created_at timestamptz not null default now()
);
create index follow_log_follower_idx on public.follow_log (follower_id, created_at);
alter table public.follow_log enable row level security;
revoke all on public.follow_log from anon, authenticated;

-- One write at a time per user (advisory lock), so the limit cannot be raced.
create function public.follows_rate_limit() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform pg_advisory_xact_lock(hashtextextended('follows:' || new.follower_id::text, 0));
  delete from public.follow_log where follower_id = new.follower_id and created_at <= now() - interval '24 hours';
  if (select count(*) from public.follow_log where follower_id = new.follower_id) >= 100 then
    raise exception 'RATE_LIMIT';
  end if;
  insert into public.follow_log (follower_id) values (new.follower_id);
  return new;
end $$;
revoke execute on function public.follows_rate_limit() from public, anon, authenticated;
create trigger follows_rate_limit before insert on public.follows
  for each row execute function public.follows_rate_limit();

alter table public.follows enable row level security;
-- Only the follower sees an edge: followers' ids are never shown to the followee (they may be anonymous).
create policy follows_select on public.follows for select to authenticated
  using (follower_id = auth.uid());
-- The followee must be a visible public profile (the subquery runs under public_profiles RLS, so
-- anonymous and banned users are excluded); a banned follower cannot follow.
create policy follows_insert on public.follows for insert to authenticated
  with check (
    follower_id = auth.uid()
    and not public.is_banned(auth.uid())
    and exists (select 1 from public.public_profiles p
                where p.user_id = followee_id and p.mode = 'public' and not public.is_banned(p.user_id))
  );
create policy follows_delete on public.follows for delete to authenticated
  using (follower_id = auth.uid());
revoke all on public.follows from anon;
revoke update, truncate, references, trigger on public.follows from authenticated;

-- ---------------------------------------------------------------------------------------------
-- RPCs (security definer, authenticated only)
-- ---------------------------------------------------------------------------------------------
create function public.search_profiles(p_q text, p_role text default null)
returns table (user_id uuid, display_name text, role text, role_verified boolean, bio text, followers int)
language plpgsql stable security definer set search_path = public as $$
declare q text := btrim(coalesce(p_q, ''));
begin
  if auth.uid() is null then raise exception 'NOT_AUTHENTICATED' using errcode = '42501'; end if;
  if char_length(q) < 2 then raise exception 'INVALID_QUERY'; end if;
  if p_role is not null and p_role not in ('user', 'trainer', 'gym_owner', 'dietitian', 'physiotherapist') then
    raise exception 'INVALID_ROLE';
  end if;
  return query
    select p.user_id, p.display_name, p.role, p.role_verified, p.bio,
           (select count(*)::int from public.follows f
            where f.followee_id = p.user_id and not public.is_banned(f.follower_id))
    from public.public_profiles p
    where p.mode = 'public' and not public.is_banned(p.user_id)
      and p.display_name ilike '%' || replace(replace(replace(q, '\', '\\'), '%', '\%'), '_', '\_') || '%' escape '\'
      and (p_role is null or p.role = p_role)
    order by p.display_name
    limit 20;
end $$;

create function public.profile_counts(p_user uuid) returns table (followers int, following int)
language plpgsql stable security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'NOT_AUTHENTICATED' using errcode = '42501'; end if;
  return query
    select (select count(*)::int from public.follows f
            where f.followee_id = p_user and not public.is_banned(f.follower_id)),
           (select count(*)::int from public.follows f where f.follower_id = p_user)
    where p_user = auth.uid()
       or exists (select 1 from public.public_profiles p
                  where p.user_id = p_user and p.mode = 'public' and not public.is_banned(p.user_id));
end $$;

-- Named shared dishes of a public profile (no author id anywhere in the output).
create function public.profile_dishes(p_user uuid) returns table (id uuid, name text, used_count int)
language plpgsql stable security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'NOT_AUTHENTICATED' using errcode = '42501'; end if;
  return query
    select d.id, d.name, d.used_count
    from public.community_dishes d
    where d.author_id = p_user and d.show_author and d.deleted_at is null and not d.hidden
      and (p_user = auth.uid()
           or exists (select 1 from public.public_profiles p
                      where p.user_id = p_user and p.mode = 'public' and not public.is_banned(p.user_id)))
    order by d.used_count desc, d.name
    limit 50;
end $$;

-- Export: the caller's own edges. For people who follow the caller only the date is given
-- (their id may belong to an anonymous user).
create function public.export_my_follows() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'NOT_AUTHENTICATED' using errcode = '42501'; end if;
  return coalesce((
    select jsonb_agg(e order by e->>'created_at', e->>'followee_id') from (
      select jsonb_build_object('direction', 'following', 'followee_id', followee_id, 'created_at', created_at) as e
      from public.follows where follower_id = uid
      union all
      select jsonb_build_object('direction', 'follower', 'created_at', created_at)
      from public.follows where followee_id = uid
    ) x
  ), '[]'::jsonb);
end $$;

do $$
declare fn text;
begin
  foreach fn in array array[
    'search_profiles(text, text)', 'profile_counts(uuid)', 'profile_dishes(uuid)', 'export_my_follows()'
  ] loop
    execute format('revoke execute on function public.%s from public, anon', fn);
    execute format('grant execute on function public.%s to authenticated', fn);
  end loop;
end $$;
