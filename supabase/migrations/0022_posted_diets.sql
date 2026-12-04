-- T-67b: posted diets. Self-declared trainers/dietitians (any role other than 'user') with a PUBLIC
-- profile publish 7-day diets that others can view, rate, comment on, report and copy to their meal
-- plan. Safety is enforced on the server twice (fitness-science "Hard safety limits"):
--  * publish gate: every day must reach the sex floor (1500 male / 1200 female);
--  * viewer gate: copy_diet_to_plan re-checks the caller's own floor / deficit / surplus limits.
-- Safety-flagged users get nothing: every view, policy and RPC below excludes them.
-- Nutrition is always computed in SQL from public foods x grams, never from client totals.

-- ---------------------------------------------------------------------------------------------
-- Helpers (no author or viewer data leaves them)
-- ---------------------------------------------------------------------------------------------
-- True when the caller has any safety flag (medical, pregnancy, eating_disorder).
create function public.is_flagged() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles p
                 where p.user_id = auth.uid() and cardinality(p.safety_flags) > 0)
$$;
revoke execute on function public.is_flagged() from public, anon;
grant execute on function public.is_flagged() to authenticated;

-- Common start of every posted-diet write RPC: signed in, not banned (one write at a time per user,
-- shared with the community lock) and not safety-flagged. Returns auth.uid().
create function public.diet_guard() returns uuid
language plpgsql security definer set search_path = public as $$
declare uid uuid := public.community_guard();
begin
  if public.is_flagged() then raise exception 'FLAGGED'; end if;
  return uid;
end $$;
revoke execute on function public.diet_guard() from public, anon, authenticated;

-- Belt and braces under the publish RPC: no row can exist (even inserted by a privileged role) with
-- a day below the sex floor (1500 male / 1200 female, fitness-science) or above 6000 kcal. The 6000
-- upper bound is a data-validation value against typos, not nutrition advice.
create function public.posted_diet_kcal_ok(k numeric[], sex text) returns boolean
language sql immutable set search_path = public as $$
  -- exactly 7 elements, no NULL (a NULL would slip through a plain < comparison) and no NaN
  -- (NaN sorts above every number, so it fails the upper bound)
  select k is not null and array_ndims(k) = 1 and cardinality(k) = 7 and not exists (
    select 1 from unnest(k) x
    where x is null or x < case sex when 'male' then 1500 else 1200 end or x > 6000)
$$;
revoke execute on function public.posted_diet_kcal_ok(numeric[], text) from public, anon, authenticated;

-- ---------------------------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------------------------
create table public.posted_diets (
  id uuid primary key default gen_random_uuid(),
  -- A diet is the author's professional content tied to their identity: it goes with the account.
  author_id uuid not null references auth.users on delete cascade,
  title text not null check (char_length(title) between 3 and 80),
  description text check (char_length(description) <= 1000),
  for_sex text not null check (for_sex in ('male', 'female')),
  diet_type text not null check (diet_type in ('veg', 'egg', 'nonveg', 'jain')),
  day_kcal numeric[] not null,
  avg_protein_g numeric not null,
  avg_fat_g numeric not null,
  avg_carbs_g numeric not null,
  rating_sum int not null default 0,
  rating_count int not null default 0,
  report_count int not null default 0,
  hidden boolean not null default false,
  hidden_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  constraint posted_diets_kcal_chk check (public.posted_diet_kcal_ok(day_kcal, for_sex))
);
create index posted_diets_author_idx on public.posted_diets (author_id, created_at);
create trigger posted_diets_updated_at before update on public.posted_diets
  for each row execute function public.set_updated_at();
alter table public.posted_diets enable row level security;
-- No policies and no client privileges: clients read through posted_diets_public only.
revoke all on public.posted_diets from anon, authenticated;

create table public.posted_diet_items (
  id uuid primary key default gen_random_uuid(),
  diet_id uuid not null references public.posted_diets on delete cascade,
  day_index smallint not null check (day_index between 0 and 6),
  meal text not null check (meal in ('breakfast', 'lunch', 'snacks', 'dinner')),
  food_id uuid not null references public.foods, -- public foods only: nutrition comes from foods
  name_snapshot text not null,
  grams numeric not null check (grams > 0)
);
create index posted_diet_items_diet_idx on public.posted_diet_items (diet_id);
alter table public.posted_diet_items enable row level security;

create table public.posted_diet_ratings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  diet_id uuid not null references public.posted_diets on delete cascade,
  useful smallint not null check (useful between 1 and 5), -- "How useful is this plan?"
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (diet_id, user_id)
);
create trigger posted_diet_ratings_updated_at before update on public.posted_diet_ratings
  for each row execute function public.set_updated_at();
alter table public.posted_diet_ratings enable row level security;
create policy posted_diet_ratings_select on public.posted_diet_ratings for select to authenticated
  using (user_id = auth.uid() and not public.is_flagged());

create table public.posted_diet_comments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  diet_id uuid not null references public.posted_diets on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 500),
  report_count int not null default 0,
  hidden boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index posted_diet_comments_diet_idx on public.posted_diet_comments (diet_id);
create index posted_diet_comments_user_idx on public.posted_diet_comments (user_id, created_at);
create trigger posted_diet_comments_updated_at before update on public.posted_diet_comments
  for each row execute function public.set_updated_at();
alter table public.posted_diet_comments enable row level security;
-- Own rows only. Others' comments are read through posted_diet_comments_public (no user id).
create policy posted_diet_comments_select on public.posted_diet_comments for select to authenticated
  using (user_id = auth.uid() and not public.is_flagged());

-- ---------------------------------------------------------------------------------------------
-- Reports: the same table and the same 3-reporter auto-hide as T-66a
-- ---------------------------------------------------------------------------------------------
alter table public.community_reports
  add column diet_id uuid references public.posted_diets on delete cascade,
  add column diet_comment_id uuid references public.posted_diet_comments on delete cascade;
alter table public.community_reports drop constraint community_reports_check;
alter table public.community_reports add constraint community_reports_target_chk check (
  (dish_id is not null)::int + (comment_id is not null)::int
  + (diet_id is not null)::int + (diet_comment_id is not null)::int = 1);
alter table public.community_reports
  add constraint community_reports_user_diet_uq unique (user_id, diet_id),
  add constraint community_reports_user_diet_comment_uq unique (user_id, diet_comment_id);

-- ---------------------------------------------------------------------------------------------
-- Filtered views (the only client read path for diets and others' comments)
-- ---------------------------------------------------------------------------------------------
-- Owner postgres, security_barrier. No author id: only the public display name, role and badge of
-- an author who has a public profile. Others see a diet only while its author is not banned, has a
-- public profile and still declares a role other than 'user'; the caller's own diets always show.
-- A safety-flagged caller gets zero rows (including their own).
create view public.posted_diets_public with (security_barrier = true) as
select d.id, d.title, d.description, d.for_sex, d.diet_type, d.day_kcal,
       d.avg_protein_g, d.avg_fat_g, d.avg_carbs_g,
       d.rating_count,
       case when d.rating_count > 0 then round(d.rating_sum::numeric / d.rating_count, 2) end as avg_rating,
       d.hidden,
       case when d.author_id = auth.uid() then d.hidden_reason end as hidden_reason,
       d.created_at, d.updated_at,
       (d.author_id = auth.uid()) as is_mine,
       pp.display_name as author_name,
       pp.role as author_role,
       pp.role_verified as author_role_verified
from public.posted_diets d
left join public.public_profiles pp on pp.user_id = d.author_id
where not public.is_flagged()
  and d.deleted_at is null
  and (d.author_id = auth.uid()
       or (not d.hidden
           and not public.is_banned(d.author_id)
           and pp.mode = 'public' and pp.role <> 'user'));
revoke all on public.posted_diets_public from anon, authenticated;
grant select on public.posted_diets_public to authenticated;

create policy posted_diet_items_select on public.posted_diet_items for select to authenticated
  using (not public.is_flagged()
         and exists (select 1 from public.posted_diets_public v where v.id = diet_id));

create view public.posted_diet_comments_public with (security_barrier = true) as
select c.id, c.diet_id, c.body, c.hidden, c.created_at, (c.user_id = auth.uid()) as is_mine
from public.posted_diet_comments c
where not public.is_flagged()
  and c.deleted_at is null
  and (c.user_id = auth.uid()
       or (not c.hidden and not public.is_banned(c.user_id)
           and exists (select 1 from public.posted_diets_public v where v.id = c.diet_id)));
revoke all on public.posted_diet_comments_public from anon, authenticated;
grant select on public.posted_diet_comments_public to authenticated;

-- Grants: writes only through the RPCs below. anon gets nothing; nobody gets TRUNCATE etc.
revoke all on public.posted_diet_items, public.posted_diet_ratings, public.posted_diet_comments from anon;
revoke insert, update, delete, truncate, references, trigger on public.posted_diet_items from authenticated;
revoke insert, update, delete, truncate, references, trigger on public.posted_diet_ratings from authenticated;
revoke insert, update, delete, truncate, references, trigger on public.posted_diet_comments from authenticated;

-- Deleting a user's ratings (account deletion cascade) keeps the diet aggregates honest.
create function public.posted_diet_ratings_after_delete() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update public.posted_diets
  set rating_sum = rating_sum - old.useful, rating_count = rating_count - 1
  where id = old.diet_id;
  return old;
end $$;
revoke execute on function public.posted_diet_ratings_after_delete() from public, anon, authenticated;
create trigger posted_diet_ratings_after_delete after delete on public.posted_diet_ratings
  for each row execute function public.posted_diet_ratings_after_delete();

-- ---------------------------------------------------------------------------------------------
-- RPCs
-- ---------------------------------------------------------------------------------------------
-- publish_diet(p): { title, description?, for_sex, diet_type, items: [{ day_index, meal, food_id, grams }] }
-- Client totals are never read; kcal and macros are computed here from foods x grams / 100.
create function public.publish_diet(p jsonb) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := public.diet_guard();
  v_role text;
  v_mode text;
  v_consent text;
  v_title text;
  v_desc text;
  v_sex text;
  v_type text;
  v_items jsonb;
  v_id uuid := gen_random_uuid();
  n_items int;
  n_found int;
  n_days int;
  v_missing text;
  v_tag_bad int;
  v_kcal numeric[];
  v_low text;
  v_high text;
  v_avg_p numeric; v_avg_f numeric; v_avg_c numeric;
begin
  select role, mode into v_role, v_mode from public.public_profiles where user_id = uid;
  if v_role is null or v_role = 'user' then raise exception 'ROLE_REQUIRED'; end if;
  if v_mode <> 'public' then raise exception 'PUBLIC_PROFILE_REQUIRED'; end if;
  select consent_version into v_consent from public.profiles where user_id = uid;
  if not public.consent_at_least(v_consent, '2026-12-v6') then raise exception 'CONSENT_REQUIRED'; end if;

  if (select count(*) from public.posted_diets
      where author_id = uid and created_at > now() - interval '24 hours') >= 3 then
    raise exception 'RATE_LIMIT';
  end if;

  if p is null or jsonb_typeof(p) <> 'object' or coalesce(jsonb_typeof(p -> 'items'), '') <> 'array' then
    raise exception 'INVALID_INPUT';
  end if;
  v_title := btrim(coalesce(p ->> 'title', ''));
  v_desc := nullif(btrim(coalesce(p ->> 'description', '')), '');
  v_sex := p ->> 'for_sex';
  v_type := p ->> 'diet_type';
  if char_length(v_title) not between 3 and 80 then raise exception 'INVALID_TITLE'; end if;
  if char_length(v_desc) > 1000 then raise exception 'INVALID_DESCRIPTION'; end if;
  if v_sex is null or v_sex not in ('male', 'female') then raise exception 'INVALID_INPUT'; end if;
  if v_type is null or v_type not in ('veg', 'egg', 'nonveg', 'jain') then raise exception 'INVALID_INPUT'; end if;
  if public.has_blocked_word(v_title) or public.has_blocked_word(v_desc) then
    raise exception 'BLOCKED_WORD';
  end if;

  -- parse items (a bad uuid or number is INVALID_INPUT); at most 200 items is a size bound
  begin
    select count(*) into n_items
    from jsonb_to_recordset(p -> 'items') as i(day_index smallint, meal text, food_id uuid, grams numeric);
  exception when invalid_text_representation or numeric_value_out_of_range or datatype_mismatch
            or invalid_parameter_value or invalid_json_text then
    raise exception 'INVALID_INPUT';
  end;
  if n_items = 0 or n_items > 200 then raise exception 'INVALID_INPUT'; end if;
  if exists (select 1 from jsonb_to_recordset(p -> 'items')
               as i(day_index smallint, meal text, food_id uuid, grams numeric)
             where i.day_index is null or i.day_index not between 0 and 6
                or i.meal is null or i.meal not in ('breakfast', 'lunch', 'snacks', 'dinner')
                or i.food_id is null or i.grams is null or i.grams <= 0) then
    raise exception 'INVALID_INPUT';
  end if;

  select count(*) into n_found from jsonb_to_recordset(p -> 'items') as i(day_index smallint, meal text, food_id uuid, grams numeric) join public.foods f on f.id = i.food_id;
  if n_found <> n_items then raise exception 'INVALID_FOOD'; end if;

  select count(distinct i.day_index) into n_days from jsonb_to_recordset(p -> 'items') as i(day_index smallint, meal text, food_id uuid, grams numeric);
  if n_days <> 7 then
    select string_agg(g::text, ',' order by g) into v_missing
    from generate_series(0, 6) g where g not in (select i.day_index from jsonb_to_recordset(p -> 'items') as i(day_index smallint, meal text, food_id uuid, grams numeric));
    raise exception 'MISSING_DAYS' using detail = v_missing;
  end if;

  -- same rule as the food search: a food is usable for a diet only if its tags carry the diet type
  select count(*) into v_tag_bad
  from jsonb_to_recordset(p -> 'items') as i(day_index smallint, meal text, food_id uuid, grams numeric) join public.foods f on f.id = i.food_id
  where not (v_type = any (coalesce(f.diet_tags, '{}')));
  if v_tag_bad > 0 then raise exception 'DIET_MISMATCH'; end if;

  -- per-day kcal from foods (unrounded for the checks, stored rounded to 0.1)
  select array_agg(d.k order by d.day_index) into v_kcal from (
    select i.day_index, sum(i.grams * f.kcal_100g / 100) as k
    from jsonb_to_recordset(p -> 'items') as i(day_index smallint, meal text, food_id uuid, grams numeric) join public.foods f on f.id = i.food_id
    group by i.day_index) d;

  -- fitness-science: kcal >= 1500 male / 1200 female. Server side, absolute, no override.
  select string_agg((g - 1)::text, ',' order by g) into v_low
  from unnest(v_kcal) with ordinality as t(k, g)
  where k < case v_sex when 'male' then 1500 else 1200 end;
  if v_low is not null then raise exception 'BELOW_FLOOR' using detail = v_low; end if;
  -- 6000 kcal/day is a typo guard (data validation), not advice
  select string_agg((g - 1)::text, ',' order by g) into v_high
  from unnest(v_kcal) with ordinality as t(k, g) where k > 6000;
  if v_high is not null then raise exception 'ABOVE_MAX' using detail = v_high; end if;

  select sum(i.grams * f.protein_100g / 100) / 7, sum(i.grams * f.fat_100g / 100) / 7,
         sum(i.grams * f.carbs_100g / 100) / 7
    into v_avg_p, v_avg_f, v_avg_c
  from jsonb_to_recordset(p -> 'items') as i(day_index smallint, meal text, food_id uuid, grams numeric) join public.foods f on f.id = i.food_id;

  insert into public.posted_diets (id, author_id, title, description, for_sex, diet_type, day_kcal,
    avg_protein_g, avg_fat_g, avg_carbs_g)
  values (v_id, uid, v_title, v_desc, v_sex, v_type,
    (select array_agg(round(k, 1)) from unnest(v_kcal) as t(k)),
    round(v_avg_p, 1), round(v_avg_f, 1), round(v_avg_c, 1));

  insert into public.posted_diet_items (diet_id, day_index, meal, food_id, name_snapshot, grams)
  select v_id, i.day_index, i.meal, i.food_id, f.name, i.grams
  from jsonb_to_recordset(p -> 'items') as i(day_index smallint, meal text, food_id uuid, grams numeric) join public.foods f on f.id = i.food_id;

  return v_id;
end $$;

create function public.unpublish_diet(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare uid uuid := public.community_guard();
begin
  update public.posted_diets set deleted_at = now()
  where id = p_id and author_id = uid and deleted_at is null;
  if not found then raise exception 'NOT_OWNER' using errcode = '42501'; end if;
end $$;

create function public.rate_diet(p_id uuid, p_useful smallint) returns void
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := public.diet_guard();
  d public.posted_diets%rowtype;
  old_val smallint;
begin
  if p_useful is null or p_useful not between 1 and 5 then raise exception 'INVALID_RATING'; end if;
  select * into d from public.posted_diets x
  where x.id = p_id
    and exists (select 1 from public.posted_diets_public v where v.id = x.id and not v.hidden)
  for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if d.author_id = uid then raise exception 'OWN_DIET'; end if;

  select useful into old_val from public.posted_diet_ratings where diet_id = p_id and user_id = uid;
  if found then
    update public.posted_diet_ratings set useful = p_useful where diet_id = p_id and user_id = uid;
    update public.posted_diets set rating_sum = rating_sum + p_useful - old_val where id = p_id;
  else
    insert into public.posted_diet_ratings (user_id, diet_id, useful) values (uid, p_id, p_useful);
    update public.posted_diets set rating_sum = rating_sum + p_useful, rating_count = rating_count + 1
    where id = p_id;
  end if;
end $$;

create function public.comment_diet(p_id uuid, p_body text) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := public.diet_guard();
  v_body text := btrim(coalesce(p_body, ''));
  v_id uuid;
begin
  if char_length(v_body) not between 1 and 500 then raise exception 'INVALID_COMMENT'; end if;
  if public.has_blocked_word(v_body) then raise exception 'BLOCKED_WORD'; end if;
  if not exists (select 1 from public.posted_diets_public v where v.id = p_id and not v.hidden) then
    raise exception 'NOT_FOUND';
  end if;
  if exists (select 1 from public.posted_diet_comments
             where user_id = uid and created_at > now() - interval '30 seconds')
     or (select count(*) from public.posted_diet_comments
         where user_id = uid and created_at > now() - interval '24 hours') >= 20 then
    raise exception 'RATE_LIMIT';
  end if;
  insert into public.posted_diet_comments (user_id, diet_id, body) values (uid, p_id, v_body)
  returning id into v_id;
  return v_id;
end $$;

create function public.delete_diet_comment(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare uid uuid := public.community_guard();
begin
  update public.posted_diet_comments set deleted_at = now()
  where id = p_id and user_id = uid and deleted_at is null;
  if not found then raise exception 'NOT_OWNER' using errcode = '42501'; end if;
end $$;

-- report_item gains the two diet targets (the old 4-argument signature is replaced).
drop function public.report_item(uuid, uuid, text, text);
create function public.report_item(p_dish_id uuid default null, p_comment_id uuid default null,
  p_reason text default null, p_note text default null,
  p_diet_id uuid default null, p_diet_comment_id uuid default null)
returns void
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := public.community_guard();
  v_author uuid;
  v_count int;
begin
  if (p_dish_id is not null)::int + (p_comment_id is not null)::int
     + (p_diet_id is not null)::int + (p_diet_comment_id is not null)::int <> 1 then
    raise exception 'INVALID_TARGET';
  end if;
  if p_reason is null or p_reason not in ('wrong_nutrition','spam','abuse','other') then
    raise exception 'INVALID_REASON';
  end if;
  if char_length(p_note) > 300 then raise exception 'INVALID_NOTE'; end if;
  if (p_diet_id is not null or p_diet_comment_id is not null) and public.is_flagged() then
    raise exception 'FLAGGED';
  end if;

  if p_dish_id is not null then
    select author_id into v_author from public.community_dishes
    where id = p_dish_id and deleted_at is null and not hidden;
  elsif p_comment_id is not null then
    select user_id into v_author from public.community_comments
    where id = p_comment_id and deleted_at is null and not hidden;
  elsif p_diet_id is not null then
    select d.author_id into v_author from public.posted_diets d
    where d.id = p_diet_id and not d.hidden
      and exists (select 1 from public.posted_diets_public v where v.id = d.id);
  else
    select c.user_id into v_author from public.posted_diet_comments c
    where c.id = p_diet_comment_id and c.deleted_at is null and not c.hidden
      and exists (select 1 from public.posted_diets_public v where v.id = c.diet_id and not v.hidden);
  end if;
  if not found then raise exception 'NOT_FOUND'; end if;
  if v_author = uid then raise exception 'OWN_ITEM'; end if;

  if exists (select 1 from public.community_reports
             where user_id = uid and (dish_id = p_dish_id or comment_id = p_comment_id
                                      or diet_id = p_diet_id or diet_comment_id = p_diet_comment_id)) then
    raise exception 'ALREADY_REPORTED';
  end if;
  if (select count(*) from public.community_reports
      where user_id = uid and created_at > now() - interval '24 hours') >= 20 then
    raise exception 'RATE_LIMIT';
  end if;

  begin
    insert into public.community_reports (user_id, dish_id, comment_id, diet_id, diet_comment_id, reason, note)
    values (uid, p_dish_id, p_comment_id, p_diet_id, p_diet_comment_id, p_reason, p_note);
  exception when unique_violation then
    raise exception 'ALREADY_REPORTED';
  end;

  if p_dish_id is not null then
    update public.community_dishes set report_count = report_count + 1 where id = p_dish_id
    returning report_count into v_count;
    if v_count >= 3 then
      update public.community_dishes set hidden = true, hidden_reason = 'reports' where id = p_dish_id;
    end if;
  elsif p_comment_id is not null then
    update public.community_comments set report_count = report_count + 1 where id = p_comment_id
    returning report_count into v_count;
    if v_count >= 3 then
      update public.community_comments set hidden = true where id = p_comment_id;
    end if;
  elsif p_diet_id is not null then
    update public.posted_diets set report_count = report_count + 1 where id = p_diet_id
    returning report_count into v_count;
    if v_count >= 3 then
      update public.posted_diets set hidden = true, hidden_reason = 'reports' where id = p_diet_id;
    end if;
  else
    update public.posted_diet_comments set report_count = report_count + 1 where id = p_diet_comment_id
    returning report_count into v_count;
    if v_count >= 3 then
      update public.posted_diet_comments set hidden = true where id = p_diet_comment_id;
    end if;
  end if;
end $$;

-- copy_diet_to_plan: the server re-checks the viewer gate (same rule as _shared/postedDietFit.ts).
-- The targets table stores only kcal and macros, not BMR/TDEE, so BMR and TDEE are recomputed from
-- the caller's profile and latest weight with the same formulas as computeTargets (Mifflin-St Jeor
-- 1990; TDEE = round(BMR x 1.2 / 1.375 / 1.55 / 1.725)). The caller still needs a latest, non-hidden
-- targets row: it is the snapshot stored on the plan and proof that targets are set.
create function public.copy_diet_to_plan(p_id uuid, p_week_start date) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := public.diet_guard();
  d public.posted_diets%rowtype;
  t public.targets%rowtype;
  pr public.profiles%rowtype;
  v_kg numeric;
  v_age int;
  v_bmr numeric;
  v_tdee numeric;
  v_floor numeric;
  v_days numeric[];
  v_plan uuid := gen_random_uuid();
  v_today date;
begin
  if p_week_start is null or extract(isodow from p_week_start) <> 1 then
    raise exception 'INVALID_WEEK';
  end if;
  select * into d from public.posted_diets x
  where x.id = p_id
    and exists (select 1 from public.posted_diets_public v where v.id = x.id and not v.hidden);
  if not found then raise exception 'NOT_FOUND'; end if;

  select * into pr from public.profiles where user_id = uid;
  select * into t from public.targets
  where user_id = uid and deleted_at is null order by date_from desc, created_at desc limit 1;
  select kg into v_kg from public.weights
  where user_id = uid and deleted_at is null order by date desc, created_at desc limit 1;
  if pr.user_id is null or t.id is null or t.hidden or v_kg is null then
    raise exception 'NO_TARGETS';
  end if;

  v_today := (now() at time zone pr.timezone)::date;
  v_age := date_part('year', age(v_today, pr.dob))::int;
  v_bmr := 10 * v_kg + 6.25 * pr.height_cm - 5 * v_age + case pr.sex when 'male' then 5 else -161 end;
  v_tdee := round(v_bmr * case pr.activity
    when 'sedentary' then 1.2 when 'light' then 1.375 when 'moderate' then 1.55 else 1.725 end);
  v_floor := greatest(v_bmr, case pr.sex when 'male' then 1500 else 1200 end);

  -- The stored day_kcal is a snapshot from publish time, but the plan below is built from the foods
  -- as they are NOW (a food's kcal can be corrected later). Gate both: the stored days and the live days.
  select d.day_kcal || coalesce(array_agg(x.k), '{}') into v_days from (
    select sum(i.grams * f.kcal_100g / 100) as k
    from public.posted_diet_items i join public.foods f on f.id = i.food_id
    where i.diet_id = d.id group by i.day_index) x;

  -- floor max(BMR, 1500/1200); deficit <= 25% of TDEE; surplus <= TDEE + 500 (fitness-science)
  if exists (select 1 from unnest(v_days) k
             where k < v_floor or k < v_tdee * 0.75 or k > v_tdee + 500) then
    raise exception 'OUT_OF_RANGE' using detail = (
      select case when bool_or(k < v_floor) then 'below_floor'
                  when bool_or(k < v_tdee * 0.75) then 'over_deficit_cap'
                  else 'over_surplus_cap' end
      from unnest(v_days) k);
  end if;

  -- Only one live plan per week: soft-delete the caller's current one first. Nothing is logged.
  update public.meal_plans set deleted_at = now()
  where user_id = uid and week_start = p_week_start and deleted_at is null;

  insert into public.meal_plans (id, user_id, week_start, target_kcal, target_protein_g, target_fat_g,
    target_carbs_g, diet_type)
  values (v_plan, uid, p_week_start, t.kcal, t.protein_g, t.fat_g, t.carbs_g, pr.diet_type);

  insert into public.meal_plan_items (user_id, plan_id, day_index, meal, food_id, name_snapshot, qty,
    unit, grams, kcal, protein_g, fat_g, carbs_g)
  select uid, v_plan, i.day_index, i.meal, i.food_id, i.name_snapshot, i.grams, 'g', i.grams,
         round(i.grams * f.kcal_100g / 100, 1), round(i.grams * f.protein_100g / 100, 1),
         round(i.grams * f.fat_100g / 100, 1), round(i.grams * f.carbs_100g / 100, 1)
  from public.posted_diet_items i join public.foods f on f.id = i.food_id
  where i.diet_id = d.id;
  return v_plan;
end $$;

-- The caller's own posted diets, items, ratings and comments for the data export. Works for a
-- flagged caller too: the export is the user's own data.
create function public.export_my_posted_diets() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'NOT_AUTHENTICATED' using errcode = '42501'; end if;
  return jsonb_build_object(
    'posted_diets', coalesce((
      select jsonb_agg(to_jsonb(d) - 'author_id' order by d.created_at, d.id)
      from public.posted_diets d where d.author_id = uid), '[]'::jsonb),
    'posted_diet_items', coalesce((
      select jsonb_agg(to_jsonb(i) order by i.diet_id, i.day_index, i.id)
      from public.posted_diet_items i join public.posted_diets d on d.id = i.diet_id
      where d.author_id = uid), '[]'::jsonb),
    'posted_diet_ratings', coalesce((
      select jsonb_agg(to_jsonb(r) order by r.created_at, r.id)
      from public.posted_diet_ratings r where r.user_id = uid), '[]'::jsonb),
    'posted_diet_comments', coalesce((
      select jsonb_agg(to_jsonb(c) order by c.created_at, c.id)
      from public.posted_diet_comments c where c.user_id = uid), '[]'::jsonb)
  );
end $$;

do $$
declare fn text;
begin
  foreach fn in array array[
    'publish_diet(jsonb)', 'unpublish_diet(uuid)', 'rate_diet(uuid, smallint)',
    'comment_diet(uuid, text)', 'delete_diet_comment(uuid)',
    'report_item(uuid, uuid, text, text, uuid, uuid)',
    'copy_diet_to_plan(uuid, date)', 'export_my_posted_diets()'
  ] loop
    execute format('revoke execute on function public.%s from public, anon', fn);
    execute format('grant execute on function public.%s to authenticated', fn);
  end loop;
end $$;

-- ---------------------------------------------------------------------------------------------
-- Retention: purge the new soft-delete tables too (children before parents, see 0008 / 0019)
-- ---------------------------------------------------------------------------------------------
create or replace function public.purge_soft_deleted() returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare t text;
begin
  foreach t in array array[
    'posted_diet_comments', 'posted_diets',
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
