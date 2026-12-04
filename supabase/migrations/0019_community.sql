-- T-66a: community dishes. Users share recipes publicly (named or anonymous), rate their ACCURACY,
-- comment and report. Nutrition is computed on the server from foods; clients never write these
-- tables directly (only security definer RPCs below), and read dishes only through filtered views.

-- ---------------------------------------------------------------------------------------------
-- Moderation helpers (no client grants)
-- ---------------------------------------------------------------------------------------------
create table public.moderation_words (word text primary key check (word = lower(word)));
alter table public.moderation_words enable row level security;
revoke all on public.moderation_words from anon, authenticated;

-- Written only by the Author (Studio/SQL), see docs/moderation.md.
create table public.user_bans (
  user_id uuid primary key references auth.users on delete cascade,
  reason text not null,
  created_at timestamptz not null default now()
);
alter table public.user_bans enable row level security;
revoke all on public.user_bans from anon, authenticated;

-- Romanised Hindi/Hinglish and English abuse. Whole-word matches only (see has_blocked_word).
insert into public.moderation_words (word) values
  ('fuck'), ('fucker'), ('fucking'), ('motherfucker'), ('shit'), ('bitch'), ('asshole'), ('bastard'),
  ('cunt'), ('dickhead'), ('nigger'), ('nigga'), ('faggot'), ('retard'), ('whore'), ('slut'), ('rapist'),
  ('chutiya'), ('chutiye'), ('chutiyapa'), ('madarchod'), ('madarchodh'), ('behenchod'), ('bhenchod'),
  ('behnchod'), ('bhosdike'), ('bhosdika'), ('bhosdi'), ('bhosda'), ('gandu'), ('gaandu'), ('lund'),
  ('lauda'), ('loda'), ('randi'), ('raand'), ('harami'), ('haramkhor'), ('haramzada'), ('kamina'),
  ('kamine'), ('bhadwa'), ('bhadwe'), ('chodu'), ('chod')
on conflict do nothing;

create function public.is_banned(uid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_bans where user_id = uid)
$$;
revoke execute on function public.is_banned(uuid) from public, anon;
grant execute on function public.is_banned(uuid) to authenticated;

-- True when a whole word of the text is in moderation_words. Checked twice: punctuation turned
-- into spaces ("shit-head") and punctuation removed ("f.u.c.k"). ASCII punctuation only, so
-- Devanagari and other scripts are untouched.
create function public.has_blocked_word(t text) returns boolean
language sql stable security definer set search_path = public as $$
  with s as (
    select lower(coalesce(t, '')) as x
  ), v as (
    select regexp_replace(x, '[\x21-\x2f\x3a-\x40\x5b-\x60\x7b-\x7e]', ' ', 'g') as spaced,
           regexp_replace(x, '[\x21-\x2f\x3a-\x40\x5b-\x60\x7b-\x7e]', '', 'g') as stripped
    from s
  )
  select exists (
    select 1 from public.moderation_words w, v
    where w.word = any (regexp_split_to_array(btrim(v.spaced), '\s+'))
       or w.word = any (regexp_split_to_array(btrim(v.stripped), '\s+'))
  )
$$;
revoke execute on function public.has_blocked_word(text) from public, anon;
grant execute on function public.has_blocked_word(text) to authenticated;

-- Same rules as src/lib/normalizeDishName.ts: lower, strip ASCII punctuation, collapse spaces, trim.
create function public.normalize_dish_name(n text) returns text
language sql immutable set search_path = public as $$
  select btrim(regexp_replace(
    regexp_replace(lower(coalesce(n, '')), '[\x21-\x2f\x3a-\x40\x5b-\x60\x7b-\x7e]', '', 'g'),
    '\s+', ' ', 'g'))
$$;
revoke execute on function public.normalize_dish_name(text) from public, anon;
grant execute on function public.normalize_dish_name(text) to authenticated;

-- Common start of every community RPC: signed in and not banned. Returns auth.uid().
create function public.community_guard() returns uuid
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'NOT_AUTHENTICATED' using errcode = '42501';
  end if;
  if public.is_banned(uid) then
    raise exception 'BANNED';
  end if;
  -- one community write at a time per user, so rate limits cannot be raced
  perform pg_advisory_xact_lock(hashtextextended('community:' || uid::text, 0));
  return uid;
end $$;
revoke execute on function public.community_guard() from public, anon, authenticated;

-- ---------------------------------------------------------------------------------------------
-- Public, opt-in display name (shared with T-67a)
-- ---------------------------------------------------------------------------------------------
create table public.public_profiles (
  user_id uuid primary key default auth.uid() references auth.users on delete cascade,
  display_name text not null check (char_length(btrim(display_name)) between 3 and 30),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index public_profiles_name_uq on public.public_profiles (lower(display_name));
create trigger public_profiles_updated_at before update on public.public_profiles
  for each row execute function public.set_updated_at();

create function public.public_profiles_check() returns trigger
language plpgsql set search_path = public as $$
begin
  if public.is_banned(new.user_id) then raise exception 'BANNED'; end if;
  -- Trim and collapse whitespace so 'Bob', 'Bob ' and 'Bo  b'-style padding cannot dodge the
  -- unique lower(display_name) index (impersonation). Runs before CHECKs and the unique index.
  new.display_name := btrim(regexp_replace(new.display_name, '\s+', ' ', 'g'));
  if public.has_blocked_word(new.display_name) then raise exception 'BLOCKED_WORD'; end if;
  return new;
end $$;
revoke execute on function public.public_profiles_check() from public, anon;
grant execute on function public.public_profiles_check() to authenticated;
create trigger public_profiles_check before insert or update on public.public_profiles
  for each row execute function public.public_profiles_check();

alter table public.public_profiles enable row level security;
create policy public_profiles_select on public.public_profiles for select to authenticated using (true);
create policy public_profiles_insert on public.public_profiles for insert to authenticated with check (user_id = auth.uid());
create policy public_profiles_update on public.public_profiles for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy public_profiles_delete on public.public_profiles for delete to authenticated using (user_id = auth.uid());
revoke all on public.public_profiles from anon;
revoke truncate, references, trigger on public.public_profiles from authenticated;

-- ---------------------------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------------------------
create table public.community_dishes (
  id uuid primary key default gen_random_uuid(),
  author_id uuid references auth.users on delete set null, -- null = deleted account (anonymous)
  show_author boolean not null,
  name text not null check (char_length(name) between 3 and 60),
  normalized_name text not null,
  ingredients_hash text not null,
  servings int check (servings between 1 and 50),
  cooked_weight_g numeric check (cooked_weight_g > 0),
  kcal_100g numeric not null check (kcal_100g between 0 and 900),
  protein_100g numeric not null check (protein_100g >= 0),
  fat_100g numeric not null check (fat_100g >= 0),
  carbs_100g numeric not null check (carbs_100g >= 0),
  fiber_100g numeric not null check (fiber_100g >= 0),
  diet_tags text[] not null default '{}',
  used_count int not null default 0,
  rating_sum int not null default 0,
  rating_count int not null default 0,
  report_count int not null default 0,
  hidden boolean not null default false,
  hidden_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create unique index community_dishes_dup_uq on public.community_dishes (normalized_name, ingredients_hash)
  where deleted_at is null;
create index community_dishes_author_idx on public.community_dishes (author_id, created_at);
create trigger community_dishes_updated_at before update on public.community_dishes
  for each row execute function public.set_updated_at();
alter table public.community_dishes enable row level security;
-- No policies and no client privileges: clients read through community_dishes_public only.
revoke all on public.community_dishes from anon, authenticated;

create table public.community_dish_items (
  id uuid primary key default gen_random_uuid(),
  dish_id uuid not null references public.community_dishes on delete cascade,
  food_id uuid not null references public.foods,
  name_snapshot text not null,
  grams numeric not null check (grams > 0)
);
create index community_dish_items_dish_idx on public.community_dish_items (dish_id);
alter table public.community_dish_items enable row level security;

create table public.community_ratings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  dish_id uuid not null references public.community_dishes on delete cascade,
  accuracy smallint not null check (accuracy between 1 and 5),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (dish_id, user_id)
);
create trigger community_ratings_updated_at before update on public.community_ratings
  for each row execute function public.set_updated_at();
alter table public.community_ratings enable row level security;
create policy community_ratings_select on public.community_ratings for select to authenticated using (user_id = auth.uid());

create table public.community_comments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  dish_id uuid not null references public.community_dishes on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 500),
  report_count int not null default 0,
  hidden boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index community_comments_dish_idx on public.community_comments (dish_id);
create index community_comments_user_idx on public.community_comments (user_id, created_at);
create trigger community_comments_updated_at before update on public.community_comments
  for each row execute function public.set_updated_at();
alter table public.community_comments enable row level security;
-- Own rows only (export). Everyone else reads comments through community_comments_public, which
-- carries no user_id, so a commenter cannot be linked to a public display name.
create policy community_comments_select on public.community_comments for select to authenticated using (user_id = auth.uid());

create table public.community_reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  dish_id uuid references public.community_dishes on delete cascade,
  comment_id uuid references public.community_comments on delete cascade,
  reason text not null check (reason in ('wrong_nutrition','spam','abuse','other')),
  note text check (char_length(note) <= 300),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  check ((dish_id is not null)::int + (comment_id is not null)::int = 1),
  unique (user_id, dish_id),
  unique (user_id, comment_id)
);
create index community_reports_user_idx on public.community_reports (user_id, created_at);
create trigger community_reports_updated_at before update on public.community_reports
  for each row execute function public.set_updated_at();
alter table public.community_reports enable row level security;
create policy community_reports_select on public.community_reports for select to authenticated using (user_id = auth.uid());

create table public.community_uses (
  dish_id uuid not null references public.community_dishes on delete cascade,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  created_at timestamptz not null default now(),
  primary key (dish_id, user_id)
);
alter table public.community_uses enable row level security;
create policy community_uses_select on public.community_uses for select to authenticated using (user_id = auth.uid());

-- ---------------------------------------------------------------------------------------------
-- Filtered views (the only client read path for dishes and others' comments)
-- ---------------------------------------------------------------------------------------------
-- Owner postgres, security_barrier. No author_id column: an anonymous dish cannot leak its author.
create view public.community_dishes_public with (security_barrier = true) as
select d.id, d.show_author, d.name, d.normalized_name, d.ingredients_hash, d.servings, d.cooked_weight_g,
       d.kcal_100g, d.protein_100g, d.fat_100g, d.carbs_100g, d.fiber_100g, d.diet_tags,
       d.used_count, d.rating_sum, d.rating_count, d.hidden,
       case when d.author_id = auth.uid() then d.hidden_reason end as hidden_reason,
       d.created_at, d.updated_at,
       (d.author_id = auth.uid()) as is_mine,
       case when d.show_author and d.author_id is not null then pp.display_name end as author_label,
       case when d.rating_count > 0 then round(d.rating_sum::numeric / d.rating_count, 2) end as avg_accuracy
from public.community_dishes d
left join public.public_profiles pp on pp.user_id = d.author_id
where d.deleted_at is null
  and ((not d.hidden and (d.author_id is null or not public.is_banned(d.author_id)))
       or d.author_id = auth.uid());
revoke all on public.community_dishes_public from anon, authenticated;
grant select on public.community_dishes_public to authenticated;

create policy community_dish_items_select on public.community_dish_items for select to authenticated
  using (exists (select 1 from public.community_dishes_public v where v.id = dish_id));

create view public.community_comments_public with (security_barrier = true) as
select c.id, c.dish_id, c.body, c.hidden, c.created_at, (c.user_id = auth.uid()) as is_mine
from public.community_comments c
where c.deleted_at is null
  and (c.user_id = auth.uid()
       or (not c.hidden and not public.is_banned(c.user_id)
           and exists (select 1 from public.community_dishes_public v where v.id = c.dish_id)));
revoke all on public.community_comments_public from anon, authenticated;
grant select on public.community_comments_public to authenticated;

-- Grants: writes only through the RPCs below. anon gets nothing; nobody gets TRUNCATE etc.
revoke all on public.community_dish_items, public.community_ratings, public.community_comments,
  public.community_reports, public.community_uses from anon;
revoke insert, update, delete, truncate, references, trigger on public.community_dish_items from authenticated;
revoke insert, update, delete, truncate, references, trigger on public.community_ratings from authenticated;
revoke insert, update, delete, truncate, references, trigger on public.community_comments from authenticated;
revoke insert, update, delete, truncate, references, trigger on public.community_reports from authenticated;
revoke insert, update, delete, truncate, references, trigger on public.community_uses from authenticated;

-- Deleting a user's ratings (account deletion cascade) keeps the dish aggregates honest.
create function public.community_ratings_after_delete() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update public.community_dishes
  set rating_sum = rating_sum - old.accuracy, rating_count = rating_count - 1
  where id = old.dish_id;
  return old;
end $$;
revoke execute on function public.community_ratings_after_delete() from public, anon, authenticated;
create trigger community_ratings_after_delete after delete on public.community_ratings
  for each row execute function public.community_ratings_after_delete();

-- ---------------------------------------------------------------------------------------------
-- RPCs
-- ---------------------------------------------------------------------------------------------
-- Consent versions look like '2026-12-v5'. Plain string comparison is wrong ('2026-12-v10' < '2026-12-v5'),
-- so compare (year, month, number) numerically. Unparseable or missing -> false.
create function public.consent_at_least(p_version text, p_minimum text) returns boolean
language plpgsql immutable set search_path = public as $$
declare
  a text[] := regexp_match(coalesce(p_version, ''), '^(\d{4})-(\d{2})-v(\d+)$');
  m text[] := regexp_match(coalesce(p_minimum, ''), '^(\d{4})-(\d{2})-v(\d+)$');
begin
  if a is null or m is null then return false; end if;
  return (a[1]::int, a[2]::int, a[3]::int) >= (m[1]::int, m[2]::int, m[3]::int);
end $$;
revoke execute on function public.consent_at_least(text, text) from public, anon, authenticated;

-- share_recipe: nutrition is computed here from foods x grams, never taken from the client.
-- Formula = recipeNutrition (src/lib/recipe.ts, T-31): total = sum(grams / 100 x per-100 g value);
-- per-100 g = total x 100 / final weight (cooked weight if given, else sum of ingredient grams);
-- kcal rounded to an integer, other values to 1 decimal. Energy check = Atwater (4P + 4C + 9F),
-- a gap above 35 % of the kcal is rejected (fitness-science "Food data energy check").
create function public.share_recipe(p_recipe_id uuid, p_show_author boolean) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := public.community_guard();
  rec public.recipes%rowtype;
  v_consent text;
  v_name text;
  v_norm text;
  v_hash text;
  v_tags text[];
  v_food_ids uuid[];
  n_items int;
  n_custom int;
  sum_g numeric; final_g numeric;
  t_kcal numeric; t_p numeric; t_f numeric; t_c numeric; t_fib numeric;
  n_k numeric; n_p numeric; n_f numeric; n_c numeric; n_fib numeric;
  v_existing uuid; v_hidden boolean;
  v_id uuid := gen_random_uuid();
begin
  select consent_version into v_consent from public.profiles where user_id = uid;
  if not public.consent_at_least(v_consent, '2026-12-v5') then
    raise exception 'CONSENT_REQUIRED';
  end if;

  select * into rec from public.recipes where id = p_recipe_id and user_id = uid and deleted_at is null;
  if not found then
    raise exception 'NOT_OWNER' using errcode = '42501';
  end if;
  if not rec.oil_answered then
    raise exception 'OIL_NOT_ANSWERED';
  end if;

  if (select count(*) from public.community_dishes
      where author_id = uid and created_at > now() - interval '24 hours') >= 5 then
    raise exception 'RATE_LIMIT';
  end if;

  select count(*), count(*) filter (where user_food_id is not null or food_id is null)
    into n_items, n_custom
  from public.recipe_items where recipe_id = rec.id and user_id = uid and deleted_at is null;
  if n_items = 0 then raise exception 'NO_ITEMS'; end if;
  if n_custom > 0 then
    raise exception 'CUSTOM_FOOD' using detail = 'Replace your own custom foods with foods from the list to share this recipe.';
  end if;

  if p_show_author is null then raise exception 'INVALID_INPUT'; end if;
  if p_show_author and not exists (select 1 from public.public_profiles where user_id = uid) then
    raise exception 'NO_DISPLAY_NAME';
  end if;

  v_name := btrim(rec.name);
  if char_length(v_name) not between 3 and 60 then raise exception 'INVALID_NAME'; end if;
  if public.has_blocked_word(v_name) then raise exception 'BLOCKED_WORD'; end if;

  select sum(i.grams),
         sum(i.grams / 100 * f.kcal_100g), sum(i.grams / 100 * f.protein_100g),
         sum(i.grams / 100 * f.fat_100g), sum(i.grams / 100 * f.carbs_100g),
         sum(i.grams / 100 * coalesce(f.fiber_100g, 0)),
         array_agg(distinct i.food_id),
         md5(string_agg(i.food_id::text || ':' || round(i.grams)::text, ',' order by i.food_id::text || ':' || round(i.grams)::text))
    into sum_g, t_kcal, t_p, t_f, t_c, t_fib, v_food_ids, v_hash
  from public.recipe_items i join public.foods f on f.id = i.food_id
  where i.recipe_id = rec.id and i.user_id = uid and i.deleted_at is null;

  final_g := coalesce(rec.cooked_weight_g, sum_g);
  n_k := round(t_kcal * 100 / final_g);
  n_p := round(t_p * 100 / final_g, 1);
  n_f := round(t_f * 100 / final_g, 1);
  n_c := round(t_c * 100 / final_g, 1);
  n_fib := round(t_fib * 100 / final_g, 1);
  if n_k > 900 then raise exception 'INVALID_NUTRITION'; end if;
  if (case when n_k > 0 then abs(n_k - (4 * n_p + 4 * n_c + 9 * n_f)) / n_k
           when 4 * n_p + 4 * n_c + 9 * n_f > 0 then 1 else 0 end) > 0.35 then
    raise exception 'ENERGY_CHECK';
  end if;

  v_norm := public.normalize_dish_name(v_name);
  select d.id, d.hidden into v_existing, v_hidden from public.community_dishes d
  where d.normalized_name = v_norm and d.ingredients_hash = v_hash and d.deleted_at is null;
  if found then
    raise exception 'DUPLICATE' using detail = case when v_hidden then null else v_existing::text end;
  end if;

  -- Diet tags: only tags that every ingredient carries (a food with no tags carries none).
  select coalesce(array_agg(t.tag order by t.tag), '{}') into v_tags
  from (
    select tag from public.foods fo, unnest(coalesce(fo.diet_tags, '{}')) as tag
    where fo.id = any (v_food_ids)
    group by tag having count(distinct fo.id) = cardinality(v_food_ids)
  ) t;

  begin
    insert into public.community_dishes (id, author_id, show_author, name, normalized_name, ingredients_hash,
      servings, cooked_weight_g, kcal_100g, protein_100g, fat_100g, carbs_100g, fiber_100g, diet_tags)
    values (v_id, uid, p_show_author, v_name, v_norm, v_hash, rec.servings, rec.cooked_weight_g,
      n_k, n_p, n_f, n_c, n_fib, v_tags);
  exception when unique_violation then
    raise exception 'DUPLICATE';
  end;

  insert into public.community_dish_items (dish_id, food_id, name_snapshot, grams)
  select v_id, i.food_id, fo.name, i.grams
  from public.recipe_items i join public.foods fo on fo.id = i.food_id
  where i.recipe_id = rec.id and i.user_id = uid and i.deleted_at is null;

  return v_id;
end $$;

create function public.unshare_dish(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare uid uuid := public.community_guard();
begin
  update public.community_dishes set deleted_at = now()
  where id = p_id and author_id = uid and deleted_at is null;
  if not found then raise exception 'NOT_OWNER' using errcode = '42501'; end if;
end $$;

create function public.rate_dish(p_id uuid, p_accuracy smallint) returns void
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := public.community_guard();
  d public.community_dishes%rowtype;
  old_acc smallint;
begin
  if p_accuracy is null or p_accuracy not between 1 and 5 then raise exception 'INVALID_RATING'; end if;
  select * into d from public.community_dishes
  where id = p_id and deleted_at is null and not hidden
    and (author_id is null or not public.is_banned(author_id))
  for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if d.author_id = uid then raise exception 'OWN_DISH'; end if;

  select accuracy into old_acc from public.community_ratings where dish_id = p_id and user_id = uid;
  if found then
    update public.community_ratings set accuracy = p_accuracy where dish_id = p_id and user_id = uid;
    update public.community_dishes set rating_sum = rating_sum + p_accuracy - old_acc where id = p_id;
  else
    insert into public.community_ratings (user_id, dish_id, accuracy) values (uid, p_id, p_accuracy);
    update public.community_dishes set rating_sum = rating_sum + p_accuracy, rating_count = rating_count + 1
    where id = p_id;
  end if;
end $$;

create function public.comment_dish(p_id uuid, p_body text) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := public.community_guard();
  v_body text := btrim(coalesce(p_body, ''));
  v_id uuid;
begin
  if char_length(v_body) not between 1 and 500 then raise exception 'INVALID_COMMENT'; end if;
  if public.has_blocked_word(v_body) then raise exception 'BLOCKED_WORD'; end if;
  if not exists (select 1 from public.community_dishes
                 where id = p_id and deleted_at is null and not hidden
                   and (author_id is null or not public.is_banned(author_id))) then
    raise exception 'NOT_FOUND';
  end if;
  if exists (select 1 from public.community_comments
             where user_id = uid and created_at > now() - interval '30 seconds')
     or (select count(*) from public.community_comments
         where user_id = uid and created_at > now() - interval '24 hours') >= 20 then
    raise exception 'RATE_LIMIT';
  end if;
  insert into public.community_comments (user_id, dish_id, body) values (uid, p_id, v_body)
  returning id into v_id;
  return v_id;
end $$;

create function public.delete_comment(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare uid uuid := public.community_guard();
begin
  update public.community_comments set deleted_at = now()
  where id = p_id and user_id = uid and deleted_at is null;
  if not found then raise exception 'NOT_OWNER' using errcode = '42501'; end if;
end $$;

-- One report per user per item; the third distinct reporter hides the item pending the Author's review.
create function public.report_item(p_dish_id uuid default null, p_comment_id uuid default null,
  p_reason text default null, p_note text default null)
returns void
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := public.community_guard();
  v_author uuid;
  v_count int;
begin
  if (p_dish_id is not null)::int + (p_comment_id is not null)::int <> 1 then
    raise exception 'INVALID_TARGET';
  end if;
  if p_reason is null or p_reason not in ('wrong_nutrition','spam','abuse','other') then
    raise exception 'INVALID_REASON';
  end if;
  if char_length(p_note) > 300 then raise exception 'INVALID_NOTE'; end if;

  if p_dish_id is not null then
    select author_id into v_author from public.community_dishes
    where id = p_dish_id and deleted_at is null and not hidden;
  else
    select user_id into v_author from public.community_comments
    where id = p_comment_id and deleted_at is null and not hidden;
  end if;
  if not found then raise exception 'NOT_FOUND'; end if;
  if v_author = uid then raise exception 'OWN_ITEM'; end if;

  if exists (select 1 from public.community_reports
             where user_id = uid and (dish_id = p_dish_id or comment_id = p_comment_id)) then
    raise exception 'ALREADY_REPORTED';
  end if;
  if (select count(*) from public.community_reports
      where user_id = uid and created_at > now() - interval '24 hours') >= 20 then
    raise exception 'RATE_LIMIT';
  end if;

  begin
    insert into public.community_reports (user_id, dish_id, comment_id, reason, note)
    values (uid, p_dish_id, p_comment_id, p_reason, p_note);
  exception when unique_violation then
    raise exception 'ALREADY_REPORTED';
  end;

  if p_dish_id is not null then
    update public.community_dishes set report_count = report_count + 1 where id = p_dish_id
    returning report_count into v_count;
    if v_count >= 3 then
      update public.community_dishes set hidden = true, hidden_reason = 'reports' where id = p_dish_id;
    end if;
  else
    update public.community_comments set report_count = report_count + 1 where id = p_comment_id
    returning report_count into v_count;
    if v_count >= 3 then
      update public.community_comments set hidden = true where id = p_comment_id;
    end if;
  end if;
end $$;

-- "Copy to my recipes": same rows save_recipe writes (user_food + recipe + items) for the caller.
create function public.use_dish(p_id uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := public.community_guard();
  d public.community_dishes%rowtype;
  v_name text;
  n int := 1;
  v_food uuid := gen_random_uuid();
  v_recipe uuid := gen_random_uuid();
  final_g numeric;
  serv int;
begin
  select * into d from public.community_dishes
  where id = p_id and deleted_at is null and not hidden
    and (author_id is null or not public.is_banned(author_id));
  if not found then raise exception 'NOT_FOUND'; end if;

  v_name := d.name || ' (community)';
  while exists (select 1 from public.user_foods where user_id = uid and name = v_name and deleted_at is null) loop
    n := n + 1;
    v_name := d.name || ' (community ' || n || ')';
  end loop;

  select coalesce(d.cooked_weight_g, sum(grams)) into final_g
  from public.community_dish_items where dish_id = d.id;
  serv := coalesce(d.servings, 1);

  insert into public.user_foods (id, user_id, name, kcal_100g, protein_100g, fat_100g, carbs_100g, fiber_100g, diet_tags, portions)
  values (v_food, uid, v_name, d.kcal_100g, d.protein_100g, d.fat_100g, d.carbs_100g, d.fiber_100g, d.diet_tags,
          jsonb_build_array(jsonb_build_object('unit', 'serving', 'grams', final_g / serv)));
  insert into public.recipes (id, user_id, name, servings, cooked_weight_g, oil_answered, user_food_id)
  values (v_recipe, uid, v_name, serv, d.cooked_weight_g, true, v_food);
  update public.user_foods set recipe_id = v_recipe where id = v_food and user_id = uid;
  insert into public.recipe_items (user_id, recipe_id, food_id, qty, unit, grams)
  select uid, v_recipe, i.food_id, i.grams, 'g', i.grams from public.community_dish_items i where i.dish_id = d.id;

  insert into public.community_uses (dish_id, user_id) values (d.id, uid) on conflict do nothing;
  if found then
    update public.community_dishes set used_count = used_count + 1 where id = d.id;
  end if;
  return v_recipe;
end $$;

-- The caller's own shared dishes (incl. hidden and unshared) with their items, for the data export.
-- The public view has no author_id, so the export cannot filter it.
create function public.export_my_community_dishes() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'NOT_AUTHENTICATED' using errcode = '42501'; end if;
  return coalesce((
    select jsonb_agg((to_jsonb(d) - 'author_id') || jsonb_build_object('items', coalesce((
      select jsonb_agg(to_jsonb(i) - 'dish_id' order by i.id) from public.community_dish_items i where i.dish_id = d.id
    ), '[]'::jsonb)) order by d.created_at, d.id)
    from public.community_dishes d where d.author_id = uid
  ), '[]'::jsonb);
end $$;

do $$
declare fn text;
begin
  foreach fn in array array[
    'share_recipe(uuid, boolean)', 'unshare_dish(uuid)', 'rate_dish(uuid, smallint)',
    'comment_dish(uuid, text)', 'delete_comment(uuid)', 'report_item(uuid, uuid, text, text)',
    'use_dish(uuid)', 'export_my_community_dishes()'
  ] loop
    execute format('revoke execute on function public.%s from public, anon', fn);
    execute format('grant execute on function public.%s to authenticated', fn);
  end loop;
end $$;

-- ---------------------------------------------------------------------------------------------
-- Retention: purge the new soft-delete tables too (children before parents, see 0008)
-- ---------------------------------------------------------------------------------------------
create or replace function public.purge_soft_deleted() returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare t text;
begin
  foreach t in array array[
    'community_comments', 'community_dishes',
    'food_logs', 'meal_template_items', 'recipe_items', 'meal_templates', 'recipes',
    'user_foods', 'day_status', 'weights', 'measurements', 'push_subscriptions'
  ] loop
    begin
      execute format('delete from public.%I where deleted_at < now() - interval ''30 days''', t);
    exception when foreign_key_violation then
      raise notice 'purge_soft_deleted: % skipped (still referenced)', t;
    end;
  end loop;
end $$;
alter function public.purge_soft_deleted() owner to postgres;
revoke execute on function public.purge_soft_deleted() from public, anon, authenticated;
