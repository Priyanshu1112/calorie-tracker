begin;
\ir _helpers.psql
select plan(147);

select tests.create_user('a@test.dev') as a \gset
select tests.create_user('b@test.dev') as b \gset
select tests.create_user('c@test.dev') as c \gset
select tests.create_user('d@test.dev') as d \gset
select tests.create_user('g@test.dev') as g \gset
select tests.create_user('h@test.dev') as h \gset
select tests.create_user('i@test.dev') as i \gset
select tests.create_user('x@test.dev') as x \gset

insert into public.profiles (user_id, dob, sex, height_cm, activity, goal, physique_goal, diet_type, timezone, consent_version)
values (:'a', '1995-05-05', 'male', 180, 'moderate', 'gain', 'aesthetic', 'nonveg', 'Asia/Kolkata', '2026-12-v5'),
       (:'b', '1995-05-05', 'male', 180, 'moderate', 'gain', 'aesthetic', 'nonveg', 'Asia/Kolkata', '2026-12-v5'),
       (:'c', '1995-05-05', 'male', 180, 'moderate', 'gain', 'aesthetic', 'nonveg', 'Asia/Kolkata', '2026-12-v4'),
       (:'x', '1995-05-05', 'male', 180, 'moderate', 'gain', 'aesthetic', 'nonveg', 'Asia/Kolkata', '2026-12-v5');

insert into public.foods (id, name, kcal_100g, protein_100g, fat_100g, carbs_100g, source, verified, diet_tags)
values ('00000000-0000-0000-0000-0000000000f1', 'Toor dal', 343, 22, 1.5, 62, 'test', true, '{veg,egg,nonveg}'),
       ('00000000-0000-0000-0000-0000000000f2', 'Ghee', 900, 0, 100, 0, 'test', true, '{veg,egg,nonveg}'),
       ('00000000-0000-0000-0000-0000000000f3', 'Bad energy', 800, 0, 0, 1, 'test', false, null);

-- recipes (inserted directly as the owner, like the app would via save_recipe)
insert into public.user_foods (id, user_id, name, kcal_100g, protein_100g, fat_100g, carbs_100g)
values ('00000000-0000-0000-0000-0000000000e1', :'a', 'My masala', 100, 5, 2, 10);
insert into public.recipes (id, user_id, name, servings, cooked_weight_g, oil_answered) values
  ('00000000-0000-0000-0000-0000000000a1', :'a', 'Dal Tadka', 2, null, true),
  ('00000000-0000-0000-0000-0000000000a2', :'a', 'Ghee Rice', 2, null, true),
  ('00000000-0000-0000-0000-0000000000a3', :'a', 'Dal Soup', 2, 220, true),
  ('00000000-0000-0000-0000-0000000000a4', :'a', 'Dal Fry', 2, null, true),
  ('00000000-0000-0000-0000-0000000000a5', :'a', 'Dal Plain', 2, null, true),
  ('00000000-0000-0000-0000-0000000000a6', :'a', 'Dal Extra', 2, null, true),
  ('00000000-0000-0000-0000-0000000000a7', :'a', 'dal  tadka!', 2, null, true),   -- duplicate of a1
  ('00000000-0000-0000-0000-0000000000a8', :'a', 'Custom curry', 2, null, true),
  ('00000000-0000-0000-0000-0000000000a9', :'a', 'Chutiya dal', 2, null, true),
  ('00000000-0000-0000-0000-0000000000aa', :'a', 'Bad energy dish', 2, null, true),
  ('00000000-0000-0000-0000-0000000000ab', :'a', 'No oil answer', 2, null, false),
  ('00000000-0000-0000-0000-0000000000b1', :'b', 'Rajma Chawal', 2, null, true),
  ('00000000-0000-0000-0000-0000000000c1', :'c', 'Old consent dal', 2, null, true);
insert into public.recipe_items (user_id, recipe_id, food_id, user_food_id, qty, unit, grams) values
  (:'a', '00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000f1', null, 100, 'g', 100),
  (:'a', '00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000f2', null, 10, 'g', 10),
  (:'a', '00000000-0000-0000-0000-0000000000a2', '00000000-0000-0000-0000-0000000000f1', null, 100, 'g', 100),
  (:'a', '00000000-0000-0000-0000-0000000000a2', '00000000-0000-0000-0000-0000000000f2', null, 5, 'g', 5),
  (:'a', '00000000-0000-0000-0000-0000000000a3', '00000000-0000-0000-0000-0000000000f1', null, 100, 'g', 100),
  (:'a', '00000000-0000-0000-0000-0000000000a3', '00000000-0000-0000-0000-0000000000f2', null, 10, 'g', 10),
  (:'a', '00000000-0000-0000-0000-0000000000a4', '00000000-0000-0000-0000-0000000000f1', null, 120, 'g', 120),
  (:'a', '00000000-0000-0000-0000-0000000000a4', '00000000-0000-0000-0000-0000000000f2', null, 15, 'g', 15),
  (:'a', '00000000-0000-0000-0000-0000000000a5', '00000000-0000-0000-0000-0000000000f1', null, 150, 'g', 150),
  (:'a', '00000000-0000-0000-0000-0000000000a6', '00000000-0000-0000-0000-0000000000f1', null, 160, 'g', 160),
  (:'a', '00000000-0000-0000-0000-0000000000a7', '00000000-0000-0000-0000-0000000000f1', null, 100, 'g', 100),
  (:'a', '00000000-0000-0000-0000-0000000000a7', '00000000-0000-0000-0000-0000000000f2', null, 10, 'g', 10),
  (:'a', '00000000-0000-0000-0000-0000000000a8', '00000000-0000-0000-0000-0000000000f1', null, 100, 'g', 100),
  (:'a', '00000000-0000-0000-0000-0000000000a8', null, '00000000-0000-0000-0000-0000000000e1', 50, 'g', 50),
  (:'a', '00000000-0000-0000-0000-0000000000a9', '00000000-0000-0000-0000-0000000000f1', null, 100, 'g', 100),
  (:'a', '00000000-0000-0000-0000-0000000000aa', '00000000-0000-0000-0000-0000000000f3', null, 100, 'g', 100),
  (:'a', '00000000-0000-0000-0000-0000000000ab', '00000000-0000-0000-0000-0000000000f1', null, 100, 'g', 100),
  (:'b', '00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-0000000000f1', null, 200, 'g', 200),
  (:'b', '00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-0000000000f2', null, 5, 'g', 5),
  (:'c', '00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-0000000000f1', null, 100, 'g', 100);

-- ============ privileges ============
select tests.as_user(:'b');
select throws_ok($q$insert into public.community_dishes (show_author, name, normalized_name, ingredients_hash, kcal_100g, protein_100g, fat_100g, carbs_100g, fiber_100g) values (false, 'Hack dish', 'hack dish', 'x', 100, 1, 1, 1, 1)$q$, '42501', null, 'authenticated cannot insert community_dishes');
select throws_ok($q$select count(*) from public.community_dishes$q$, '42501', null, 'authenticated cannot select community_dishes directly');
select throws_ok($q$update public.community_dishes set hidden = false$q$, '42501', null, 'authenticated cannot update community_dishes');
select throws_ok($q$delete from public.community_dishes$q$, '42501', null, 'authenticated cannot delete community_dishes');
select throws_ok($q$insert into public.community_dish_items (dish_id, food_id, name_snapshot, grams) values (gen_random_uuid(), '00000000-0000-0000-0000-0000000000f1', 'x', 1)$q$, '42501', null, 'authenticated cannot insert community_dish_items');
select throws_ok($q$insert into public.community_ratings (dish_id, accuracy) values (gen_random_uuid(), 5)$q$, '42501', null, 'authenticated cannot insert community_ratings');
select throws_ok($q$insert into public.community_comments (dish_id, body) values (gen_random_uuid(), 'hi')$q$, '42501', null, 'authenticated cannot insert community_comments');
select throws_ok($q$insert into public.community_reports (dish_id, reason) values (gen_random_uuid(), 'spam')$q$, '42501', null, 'authenticated cannot insert community_reports');
select throws_ok($q$insert into public.community_uses (dish_id) values (gen_random_uuid())$q$, '42501', null, 'authenticated cannot insert community_uses');
select throws_ok($q$truncate public.community_dishes$q$, '42501', null, 'truncate community_dishes denied');
select throws_ok($q$truncate public.community_dish_items$q$, '42501', null, 'truncate community_dish_items denied');
select throws_ok($q$truncate public.community_ratings$q$, '42501', null, 'truncate community_ratings denied');
select throws_ok($q$truncate public.community_comments$q$, '42501', null, 'truncate community_comments denied');
select throws_ok($q$truncate public.community_reports$q$, '42501', null, 'truncate community_reports denied');
select throws_ok($q$truncate public.community_uses$q$, '42501', null, 'truncate community_uses denied');
select throws_ok($q$truncate public.public_profiles$q$, '42501', null, 'truncate public_profiles denied');
select throws_ok($q$select * from public.moderation_words$q$, '42501', null, 'moderation_words unreadable');
select throws_ok($q$select * from public.user_bans$q$, '42501', null, 'user_bans unreadable');
select throws_ok($q$insert into public.user_bans (user_id, reason) values (gen_random_uuid(), 'x')$q$, '42501', null, 'user_bans not writable');
reset role;
select is((select count(*)::int from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relname in ('community_dishes','community_dish_items','community_ratings','community_comments',
    'community_reports','community_uses','public_profiles','moderation_words','user_bans','community_dishes_public','community_comments_public')
    and has_table_privilege('anon', c.oid, 'select,insert,update,delete,truncate,references,trigger')), 0, 'anon has no privileges on any new table or view');
select is((select count(*)::int from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and p.proname in ('share_recipe','unshare_dish','rate_dish','comment_dish','delete_comment','report_item','use_dish','export_my_community_dishes','is_banned','has_blocked_word')
    and has_function_privilege('anon', p.oid, 'execute')), 0, 'anon cannot execute the community functions');
select is((select count(*)::int from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and p.proname in ('share_recipe','unshare_dish','rate_dish','comment_dish','delete_comment','report_item','use_dish','export_my_community_dishes','community_guard')
    and (not p.prosecdef or p.proconfig is null or not (p.proconfig::text like '%search_path=public%'))), 0, 'every community RPC is security definer with pinned search_path');

-- ============ helpers ============
select is(public.normalize_dish_name('  Dal,  TADKA!! '), 'dal tadka', 'normalize_dish_name known value');
select is(public.has_blocked_word('Nice dal'), false, 'clean text passes the word filter');
select is(public.has_blocked_word('what a Chutiya!'), true, 'blocked word with punctuation');
select is(public.has_blocked_word('c.h.u.t.i.y.a'), true, 'blocked word with dots between letters is caught');
select is(public.has_blocked_word('shit-head'), true, 'blocked word joined by hyphen');
select is(public.has_blocked_word('f.u.c.k'), true, 'blocked word with dots between letters');
select is(public.has_blocked_word('classic assam tea'), false, 'whole words only (no substring match)');

-- ============ public_profiles (two-user) ============
select tests.as_user(:'a');
select lives_ok(format($q$insert into public.public_profiles (display_name) values ('ChefAsha')$q$), 'A creates a display name');
select throws_ok($q$insert into public.public_profiles (user_id, display_name) values (auth.uid(), 'Another one')$q$, '23505', null, 'one profile per user');
reset role;
select tests.as_user(:'b');
select throws_ok($q$insert into public.public_profiles (display_name) values ('chefasha')$q$, '23505', null, 'display name unique case-insensitively');
select throws_ok($q$insert into public.public_profiles (display_name) values ('chefasha ')$q$, '23505', null, 'trailing space cannot dodge display name uniqueness');
select throws_ok($q$insert into public.public_profiles (display_name) values (E'\tChefAsha  ')$q$, '23505', null, 'tab/space padding cannot dodge display name uniqueness');
select throws_ok($q$insert into public.public_profiles (display_name) values ('Madarchod')$q$, 'P0001', 'BLOCKED_WORD', 'blocked display name rejected');
select throws_ok($q$insert into public.public_profiles (display_name) values ('ab')$q$, '23514', null, 'display name shorter than 3 rejected');
select throws_ok(format($q$insert into public.public_profiles (user_id, display_name) values (%L, 'Forged')$q$, :'a'), '42501', null, 'B cannot insert with A user_id');
with u as (update public.public_profiles set display_name = 'Hijacked' returning 1) select is((select count(*)::int from u), 0, 'B update public_profiles affects 0 rows');
with dl as (delete from public.public_profiles returning 1) select is((select count(*)::int from dl), 0, 'B delete public_profiles affects 0 rows');
select is((select display_name from public.public_profiles limit 1), null, 'T-67a: anonymous (default) profiles are not readable by other users');
reset role;
select tests.as_user(:'h');
select lives_ok($q$insert into public.public_profiles (display_name) values ('  Bhai   Jaan ')$q$, 'padded name is accepted once normalised');
select is((select display_name from public.public_profiles where user_id = auth.uid()), 'Bhai Jaan', 'display name stored trimmed with single spaces');
reset role;

-- ============ consent_at_least ============
select ok(public.consent_at_least('2026-12-v10', '2026-12-v5'), 'v10 is at least v5 (numeric, not lexical)');
select ok(not public.consent_at_least('2026-12-v5', '2026-12-v10'), 'v5 is below v10');
select ok(public.consent_at_least('2026-12-v5', '2026-12-v5'), 'equal versions pass');
select ok(not public.consent_at_least('2026-12-v4', '2026-12-v5'), 'v4 is below v5');
select ok(public.consent_at_least('2027-01-v1', '2026-12-v5'), 'a later month passes');
select ok(not public.consent_at_least(null, '2026-12-v5'), 'null fails');
select ok(not public.consent_at_least('garbage', '2026-12-v5'), 'unparseable fails');

-- ============ share_recipe ============
select tests.as_user(:'b');
select throws_ok($q$select public.share_recipe('00000000-0000-0000-0000-0000000000a1', false)$q$, '42501', 'NOT_OWNER', 'B cannot share A recipe');
select throws_ok($q$select public.share_recipe('00000000-0000-0000-0000-0000000000b1', true)$q$, 'P0001', 'NO_DISPLAY_NAME', 'named share needs a display name');
reset role;
select tests.as_user(:'c');
select throws_ok($q$select public.share_recipe('00000000-0000-0000-0000-0000000000c1', false)$q$, 'P0001', 'CONSENT_REQUIRED', 'consent below v5 blocks sharing');
reset role;
select tests.as_user(:'a');
select throws_ok($q$select public.share_recipe('00000000-0000-0000-0000-0000000000a8', false)$q$, 'P0001', 'CUSTOM_FOOD', 'recipe with a custom food cannot be shared');
select throws_ok($q$select public.share_recipe('00000000-0000-0000-0000-0000000000a9', false)$q$, 'P0001', 'BLOCKED_WORD', 'blocked word in the name');
select throws_ok($q$select public.share_recipe('00000000-0000-0000-0000-0000000000aa', false)$q$, 'P0001', 'ENERGY_CHECK', 'energy mismatch over 35 % rejected');
select throws_ok($q$select public.share_recipe('00000000-0000-0000-0000-0000000000ab', false)$q$, 'P0001', 'OIL_NOT_ANSWERED', 'oil question must be answered');
select throws_ok($q$select public.share_recipe(gen_random_uuid(), false)$q$, '42501', 'NOT_OWNER', 'unknown recipe id -> NOT_OWNER');
select public.share_recipe('00000000-0000-0000-0000-0000000000a1', false) as d1 \gset
select public.share_recipe('00000000-0000-0000-0000-0000000000a2', true) as d2 \gset
select public.share_recipe('00000000-0000-0000-0000-0000000000a3', true) as d3 \gset
select public.share_recipe('00000000-0000-0000-0000-0000000000a4', true) as d4 \gset
reset role;

-- hand-computed: 100 g dal (343/22/1.5/62) + 10 g ghee (900/0/100/0), no cooked weight -> 110 g
-- total kcal 433, P 22, F 11.5, C 62 -> per 100 g: kcal 393.64 -> 394, P 20.0, F 10.45 -> 10.5, C 56.36 -> 56.4
select results_eq(format($q$select kcal_100g, protein_100g, fat_100g, carbs_100g, fiber_100g from public.community_dishes where id = %L$q$, :'d1'),
  $q$values (394::numeric, 20.0::numeric, 10.5::numeric, 56.4::numeric, 0::numeric)$q$, 'nutrition computed in SQL equals the hand-computed fixture');
-- with cooked weight 220 g: kcal 433 x 100 / 220 = 196.8 -> 197, P 10.0, F 5.2 (5.227), C 28.2 (28.18)
select results_eq(format($q$select kcal_100g, protein_100g, fat_100g, carbs_100g from public.community_dishes where id = %L$q$, :'d3'),
  $q$values (197::numeric, 10.0::numeric, 5.2::numeric, 28.2::numeric)$q$, 'cooked weight is the divisor when given');
select is((select diet_tags from public.community_dishes where id = :'d1'), '{egg,nonveg,veg}'::text[], 'diet tags are the intersection of the ingredients');
select is((select count(*)::int from public.community_dish_items where dish_id = :'d1'), 2, 'items copied');
select is((select author_id from public.community_dishes where id = :'d1'), :'a'::uuid, 'author_id stored');

select tests.as_user(:'a');
select throws_ok($q$select public.share_recipe('00000000-0000-0000-0000-0000000000a7', false)$q$, 'P0001', 'DUPLICATE', 'same name (normalized) and ingredients -> DUPLICATE');
select is((select count(*)::int from public.community_dishes_public where is_mine), 4, 'A sees own 4 dishes in the view');
select public.share_recipe('00000000-0000-0000-0000-0000000000a5', false) as d5 \gset
select throws_ok($q$select public.share_recipe('00000000-0000-0000-0000-0000000000a6', false)$q$, 'P0001', 'RATE_LIMIT', '6th share within 24 h -> RATE_LIMIT');
reset role;
select is((select count(*)::int from public.community_dishes where author_id = :'a'), 5, 'rejected shares left no rows');

-- banned user
insert into public.user_bans (user_id, reason) values (:'x', 'test');
insert into public.recipes (id, user_id, name, servings, oil_answered) values ('00000000-0000-0000-0000-0000000000d1', :'x', 'Banned dal', 2, true);
insert into public.recipe_items (user_id, recipe_id, food_id, qty, unit, grams) values (:'x', '00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-0000000000f1', 100, 'g', 100);
select tests.as_user(:'x');
select throws_ok($q$select public.share_recipe('00000000-0000-0000-0000-0000000000d1', false)$q$, 'P0001', 'BANNED', 'banned user cannot share');
select throws_ok(format($q$select public.comment_dish(%L, 'hello')$q$, :'d1'), 'P0001', 'BANNED', 'banned user cannot comment');
select throws_ok(format($q$select public.rate_dish(%L, 3::smallint)$q$, :'d1'), 'P0001', 'BANNED', 'banned user cannot rate');
select throws_ok(format($q$select public.report_item(%L, null, 'spam', null)$q$, :'d1'), 'P0001', 'BANNED', 'banned user cannot report');
select throws_ok(format($q$select public.use_dish(%L)$q$, :'d1'), 'P0001', 'BANNED', 'banned user cannot copy');
select throws_ok($q$insert into public.public_profiles (display_name) values ('Banned Name')$q$, 'P0001', 'BANNED', 'banned user cannot create a display name');
reset role;

-- ============ anonymity ============
select tests.as_user(:'b');
select is((select count(*)::int from information_schema.columns where table_schema = 'public' and table_name = 'community_dishes_public' and column_name = 'author_id'), 0, 'view has no author_id column');
select is((select author_label from public.community_dishes_public where id = :'d1'), null, 'anonymous dish: author_label null');
select is((select author_label from public.community_dishes_public where id = :'d2'), 'ChefAsha', 'named dish: author_label is the display name');
select is((select is_mine from public.community_dishes_public where id = :'d1'), false, 'is_mine false for B');
select is((select count(*)::int from public.community_dish_items where dish_id = :'d1'), 2, 'B reads items of a visible dish');
reset role;

-- ============ rating ============
select tests.as_user(:'a');
select throws_ok(format($q$select public.rate_dish(%L, 5::smallint)$q$, :'d1'), 'P0001', 'OWN_DISH', 'cannot rate own dish');
reset role;
select tests.as_user(:'b');
select throws_ok(format($q$select public.rate_dish(%L, 6::smallint)$q$, :'d1'), 'P0001', 'INVALID_RATING', 'accuracy must be 1-5');
select lives_ok(format($q$select public.rate_dish(%L, 4::smallint)$q$, :'d1'), 'B rates');
select lives_ok(format($q$select public.rate_dish(%L, 2::smallint)$q$, :'d1'), 'B rates again (update)');
select results_eq(format($q$select rating_count, rating_sum, avg_accuracy from public.community_dishes_public where id = %L$q$, :'d1'),
  $q$values (1, 2, 2.00::numeric)$q$, 'second rating updates; count stays 1');
reset role;
select tests.as_user(:'a');
select is((select count(*)::int from public.community_ratings), 0, 'A cannot see B ratings');
select throws_ok($q$update public.community_ratings set accuracy = 5$q$, '42501', null, 'A cannot update ratings');
select throws_ok($q$delete from public.community_ratings$q$, '42501', null, 'A cannot delete ratings');
reset role;

-- ============ comments ============
select tests.as_user(:'b');
select public.comment_dish(:'d1', '  Looks right to me  ') as cm1 \gset
select throws_ok(format($q$select public.comment_dish(%L, 'second quickly')$q$, :'d1'), 'P0001', 'RATE_LIMIT', 'second comment within 30 s -> RATE_LIMIT');
reset role;
select tests.as_user(:'c');
select throws_ok(format($q$select public.comment_dish(%L, 'you are a chutiya')$q$, :'d1'), 'P0001', 'BLOCKED_WORD', 'blocked word in comment');
select throws_ok(format($q$select public.comment_dish(%L, '   ')$q$, :'d1'), 'P0001', 'INVALID_COMMENT', 'empty comment');
select throws_ok(format($q$select public.comment_dish(%L, %L)$q$, :'d1', repeat('x', 501)), 'P0001', 'INVALID_COMMENT', 'comment over 500 chars');
select is((select body from public.community_comments_public where id = :'cm1'), 'Looks right to me', 'C reads B comment (trimmed) through the view');
select is((select count(*)::int from information_schema.columns where table_schema = 'public' and table_name = 'community_comments_public' and column_name = 'user_id'), 0, 'comment view has no user_id');
select is((select count(*)::int from public.community_comments), 0, 'C cannot read B comment from the table');
select throws_ok(format($q$select public.delete_comment(%L)$q$, :'cm1'), '42501', 'NOT_OWNER', 'C cannot delete B comment');
reset role;
-- 20 per 24 h
insert into public.community_comments (user_id, dish_id, body, created_at)
select :'i', :'d1', 'old ' || n, now() - interval '1 hour' from generate_series(1, 20) n;
select tests.as_user(:'i');
select throws_ok(format($q$select public.comment_dish(%L, 'one too many')$q$, :'d1'), 'P0001', 'RATE_LIMIT', '21st comment in 24 h -> RATE_LIMIT');
reset role;
-- own comment delete
select tests.as_user(:'b');
select lives_ok(format($q$select public.delete_comment(%L)$q$, :'cm1'), 'B deletes own comment');
select is((select count(*)::int from public.community_comments_public where id = :'cm1'), 0, 'deleted comment disappears from the view');
reset role;

-- ============ reports and auto-hide ============
select tests.as_user(:'a');
select throws_ok(format($q$select public.report_item(%L, null, 'spam', null)$q$, :'d1'), 'P0001', 'OWN_ITEM', 'cannot report own dish');
reset role;
select tests.as_user(:'b');
select throws_ok(format($q$select public.report_item(%L, %L, 'spam', null)$q$, :'d2', :'cm1'), 'P0001', 'INVALID_TARGET', 'exactly one target');
select throws_ok(format($q$select public.report_item(%L, null, 'bogus', null)$q$, :'d2'), 'P0001', 'INVALID_REASON', 'reason must be known');
select lives_ok(format($q$select public.report_item(%L, null, 'wrong_nutrition', 'kcal too low')$q$, :'d2'), 'B reports d2');
select throws_ok(format($q$select public.report_item(%L, null, 'spam', null)$q$, :'d2'), 'P0001', 'ALREADY_REPORTED', 'reporting twice -> ALREADY_REPORTED');
reset role;
select is((select report_count from public.community_dishes where id = :'d2'), 1, 'report_count 1');
select tests.as_user(:'c');
select lives_ok(format($q$select public.report_item(%L, null, 'abuse', null)$q$, :'d2'), 'C reports d2');
reset role;
select is((select hidden from public.community_dishes where id = :'d2'), false, 'two reports do not hide');
select tests.as_user(:'d');
select lives_ok(format($q$select public.report_item(%L, null, 'spam', null)$q$, :'d2'), 'D reports d2');
select is((select count(*)::int from public.community_dishes_public where id = :'d2'), 0, 'hidden dish invisible to D');
reset role;
select is((select hidden_reason from public.community_dishes where id = :'d2'), 'reports', 'third distinct reporter hides the dish');
select tests.as_user(:'b');
select is((select count(*)::int from public.community_dishes_public where id = :'d2'), 0, 'hidden dish invisible to B');
select is((select count(*)::int from public.community_dish_items where dish_id = :'d2'), 0, 'items of a hidden dish invisible to B');
select throws_ok(format($q$select public.rate_dish(%L, 3::smallint)$q$, :'d2'), 'P0001', 'NOT_FOUND', 'cannot rate a hidden dish');
reset role;
select tests.as_user(:'c');
select is((select count(*)::int from public.community_dishes_public where id = :'d2'), 0, 'hidden dish invisible to C');
reset role;
select tests.as_user(:'a');
select results_eq(format($q$select hidden, hidden_reason from public.community_dishes_public where id = %L$q$, :'d2'),
  $q$values (true, 'reports'::text)$q$, 'hidden dish visible to its author with the reason');
select is((select count(*)::int from public.community_dish_items where dish_id = :'d2'), 2, 'author still reads items of own hidden dish');
reset role;
-- comment reports hide a comment
select tests.as_user(:'a');
select public.comment_dish(:'d1', 'Author note on the dish') as cm2 \gset
reset role;
select tests.as_user(:'b');
select public.report_item(null, :'cm2', 'abuse', null);
reset role;
select tests.as_user(:'c');
select public.report_item(null, :'cm2', 'abuse', null);
reset role;
select tests.as_user(:'d');
select public.report_item(null, :'cm2', 'abuse', null);
select is((select count(*)::int from public.community_comments_public where id = :'cm2'), 0, '3 reports hide a comment');
reset role;
-- 20 reports per 24 h
insert into public.community_dishes (author_id, show_author, name, normalized_name, ingredients_hash, kcal_100g, protein_100g, fat_100g, carbs_100g, fiber_100g)
select null, false, 'Seed dish ' || n, 'seed dish ' || n, 'h' || n, 100, 1, 1, 1, 1 from generate_series(1, 20) n;
insert into public.community_reports (user_id, dish_id, reason, created_at)
select :'g', id, 'spam', now() - interval '1 hour' from public.community_dishes where name like 'Seed dish %';
select tests.as_user(:'g');
select throws_ok(format($q$select public.report_item(%L, null, 'spam', null)$q$, :'d4'), 'P0001', 'RATE_LIMIT', '21st report in 24 h -> RATE_LIMIT');
reset role;
-- reports are private
select tests.as_user(:'b');
select is((select count(*)::int from public.community_reports), 2, 'B sees only own 2 reports');
select throws_ok($q$update public.community_reports set reason = 'other'$q$, '42501', null, 'B cannot update reports');
select throws_ok($q$delete from public.community_reports$q$, '42501', null, 'B cannot delete reports');
reset role;

-- ============ use_dish ============
select tests.as_user(:'b');
select public.use_dish(:'d1') as r1 \gset
select is((select count(*)::int from public.recipes where id = :'r1' and user_id = :'b'), 1, 'use_dish creates a recipe owned by the caller');
select is((select count(*)::int from public.recipe_items where recipe_id = :'r1' and user_id = :'b' and food_id is not null), 2, 'recipe items copied');
select is((select uf.name from public.recipes r join public.user_foods uf on uf.id = r.user_food_id where r.id = :'r1'), 'Dal Tadka (community)', 'linked user food named "<name> (community)"');
select results_eq(format($q$select uf.kcal_100g, uf.recipe_id = %L from public.user_foods uf where uf.name = 'Dal Tadka (community)'$q$, :'r1'),
  $q$values (394::numeric, true)$q$, 'user food carries the dish nutrition and is linked');
select is((select oil_answered from public.recipes where id = :'r1'), true, 'oil_answered true');
select public.use_dish(:'d1') as r1b \gset
select is((select used_count from public.community_dishes_public where id = :'d1'), 1, 'used_count counts a user once');
select is(:'r1b'::uuid, :'r1'::uuid, 'second use_dish of the same dish returns the existing copy');
select is((select count(*)::int from public.user_foods where name like 'Dal Tadka (community%' and user_id = :'b'), 1, 'two uses -> one copy (no clutter)');
select is((select count(*)::int from public.recipes where user_id = :'b' and name like 'Dal Tadka (community%'), 1, 'two uses -> one recipe');
update public.recipes set deleted_at = now() where id = :'r1';
select public.use_dish(:'d1') as r1c \gset
select isnt(:'r1c'::uuid, :'r1'::uuid, 'after deleting the copy, use_dish makes a fresh one');
select is((select used_count from public.community_dishes_public where id = :'d1'), 1, 're-copy does not double count');
reset role;
select tests.as_user(:'c');
select public.use_dish(:'d1');
select is((select used_count from public.community_dishes_public where id = :'d1'), 2, 'used_count counts a second user');
select is((select count(*)::int from public.community_uses), 1, 'C sees only own use row');
select throws_ok(format($q$select public.use_dish(%L)$q$, :'d2'), 'P0001', 'NOT_FOUND', 'cannot copy a hidden dish');
reset role;

-- ============ unshare, export, purge ============
select tests.as_user(:'b');
select throws_ok(format($q$select public.unshare_dish(%L)$q$, :'d4'), '42501', 'NOT_OWNER', 'B cannot unshare A dish');
select is(jsonb_array_length(public.export_my_community_dishes()), 0, 'B export has no dishes');
reset role;
select tests.as_user(:'a');
select lives_ok(format($q$select public.unshare_dish(%L)$q$, :'d4'), 'A unshares own dish');
select is((select count(*)::int from public.community_dishes_public where id = :'d4'), 0, 'unshared dish disappears from the view');
select is(jsonb_array_length(public.export_my_community_dishes()), 5, 'A export lists every own dish incl. hidden and unshared');
select is((select count(*)::int from jsonb_array_elements(public.export_my_community_dishes()) e where e ? 'author_id'), 0, 'export has no author_id key');
reset role;
update public.community_dishes set deleted_at = now() - interval '31 days' where id = :'d4';
select public.purge_soft_deleted();
select is((select count(*)::int from public.community_dishes where id = :'d4'), 0, 'purge removes unshared dishes after 30 days');

-- ============ account deletion ============
-- B shares a dish; A rates and comments on it; then A is deleted.
select tests.as_user(:'b');
insert into public.public_profiles (display_name) values ('Bhaiya B');
select public.share_recipe('00000000-0000-0000-0000-0000000000b1', true) as db1 \gset
reset role;
select tests.as_user(:'a');
select public.rate_dish(:'db1', 5::smallint);
reset role;
with ins as (insert into public.community_comments (user_id, dish_id, body, created_at)
  values (:'a', :'db1', 'Great stuff', now() - interval '1 hour') returning id)
select id as cma from ins \gset
select tests.as_user(:'g');
select public.rate_dish(:'db1', 3::smallint);
reset role;
select tests.as_user(:'b');
select is((select count(*)::int from public.community_comments_public where id = :'cma'), 1, 'A comment visible before deletion');
reset role;
select results_eq(format($q$select rating_count, rating_sum from public.community_dishes where id = %L$q$, :'db1'), $q$values (2, 8)$q$, 'aggregates before deletion');
delete from auth.users where id = :'a';
select is((select count(*)::int from public.community_dishes where id in (:'d1', :'d3', :'d5') and author_id is null), 3, 'A dishes stay with author_id null');
select tests.as_user(:'b');
select is((select author_label from public.community_dishes_public where id = :'d3'), null, 'named dish of a deleted account becomes anonymous');
select is((select count(*)::int from public.community_dishes_public where id = :'d3'), 1, 'dish still visible');
select is((select count(*)::int from public.community_comments_public where id = :'cma'), 0, 'deleted user comments are gone');
reset role;
select results_eq(format($q$select rating_count, rating_sum from public.community_dishes where id = %L$q$, :'db1'), $q$values (1, 3)$q$, 'aggregates corrected after the deleted user ratings cascade away');
select is((select count(*)::int from public.community_ratings where user_id = :'a'), 0, 'deleted user ratings are gone');

select * from finish();
rollback;
