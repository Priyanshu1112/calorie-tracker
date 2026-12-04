begin;
\ir _helpers.psql
select plan(151);

select tests.create_user('a@test.dev') as a \gset
select tests.create_user('b@test.dev') as b \gset
select tests.create_user('c@test.dev') as c \gset
select tests.create_user('d@test.dev') as d \gset
select tests.create_user('e@test.dev') as e \gset
select tests.create_user('f@test.dev') as f \gset
select tests.create_user('g@test.dev') as g \gset
select tests.create_user('h@test.dev') as h \gset
select tests.create_user('i@test.dev') as i \gset

insert into public.profiles (user_id, dob, sex, height_cm, activity, goal, physique_goal, diet_type, timezone, consent_version, safety_flags)
select u, '1995-05-05', case when u = :'h' then 'female' else 'male' end, 180, 'moderate', 'maintain', 'general', 'nonveg',
       'Asia/Kolkata', '2026-12-v6', case when u = :'e' then array['medical'] else '{}'::text[] end
from (values (:'a'::uuid), (:'b'), (:'c'), (:'d'), (:'e'), (:'f'), (:'g'), (:'h'), (:'i')) t(u);

insert into public.public_profiles (user_id, display_name, mode, role) values
  (:'a', 'Coach Asha', 'public', 'trainer'),
  (:'c', 'Plain Cee', 'public', 'user'),
  (:'d', 'Banned Dee', 'public', 'trainer'),
  (:'e', 'Flagged Eee', 'public', 'trainer'),
  (:'f', 'Anon Eff', 'anonymous', 'trainer'),
  (:'h', 'Diet Hana', 'public', 'dietitian');
insert into public.user_bans (user_id, reason) values (:'d', 'test');

-- B: weight 65 kg, male 180 cm, 1995-05-05 (age 31), moderate: BMR 1625, TDEE 2519 (floor 1625, deficit cap 1889.25, surplus 3019)
insert into public.weights (user_id, date, kg) values (:'b', '2026-12-01', 65);
insert into public.targets (user_id, date_from, kcal, protein_g, fat_g, carbs_g, source)
values (:'b', '2026-12-01', 2519, 117, 65, 300, 'formula');

-- two foods: veg (100 kcal / 100 g) and an egg/nonveg-only one
insert into public.foods (id, name, kcal_100g, protein_100g, fat_100g, carbs_100g, source, verified, diet_tags) values
  ('00000000-0000-4000-8000-0000000000f1', 'tdiet veg food', 100, 10, 5, 10, 'test', true, array['veg','egg','nonveg']),
  ('00000000-0000-4000-8000-0000000000f2', 'tdiet chicken', 100, 20, 2, 0, 'test', true, array['nonveg']);

-- helpers (rolled back at the end): a 7-day payload with the given kcal per day (1 g of the food = 1 kcal)
create function public.zz_mk(p_sex text, k numeric[], p_type text default 'veg', p_title text default 'Lean plan',
  p_food text default '00000000-0000-4000-8000-0000000000f1') returns jsonb language sql as $$
  select jsonb_build_object('title', p_title, 'for_sex', p_sex, 'diet_type', p_type, 'description', ' a plan ',
    'items', (select jsonb_agg(jsonb_build_object('day_index', g - 1, 'meal', 'lunch', 'food_id', p_food, 'grams', x))
              from unnest(k) with ordinality t(x, g)))
$$;
create function public.zz_err(q text) returns text language plpgsql as $$
declare m text; d text;
begin
  execute q;
  return 'ok';
exception when others then
  get stacked diagnostics d = pg_exception_detail;
  m := sqlerrm;
  return m || '|' || coalesce(d, '');
end $$;

-- ============ privileges ============
reset role;
select tests.as_user(:'b');
select throws_ok($q$truncate public.posted_diets$q$, '42501', null, 'truncate posted_diets denied');
select throws_ok($q$truncate public.posted_diet_items$q$, '42501', null, 'truncate posted_diet_items denied');
select throws_ok($q$truncate public.posted_diet_ratings$q$, '42501', null, 'truncate posted_diet_ratings denied');
select throws_ok($q$truncate public.posted_diet_comments$q$, '42501', null, 'truncate posted_diet_comments denied');
select throws_ok($q$select * from public.posted_diets$q$, '42501', null, 'posted_diets not selectable directly');
select throws_ok($q$insert into public.posted_diets (author_id, title, for_sex, diet_type, day_kcal, avg_protein_g, avg_fat_g, avg_carbs_g)
  values (auth.uid(), 'Sneaky plan', 'male', 'veg', array[1000,1000,1000,1000,1000,1000,1000], 1, 1, 1)$q$, '42501', null, 'direct insert denied');
select throws_ok($q$insert into public.posted_diet_items (diet_id, day_index, meal, food_id, name_snapshot, grams)
  values (gen_random_uuid(), 0, 'lunch', gen_random_uuid(), 'x', 1)$q$, '42501', null, 'direct item insert denied');
select throws_ok($q$insert into public.posted_diet_ratings (diet_id, useful) values (gen_random_uuid(), 5)$q$, '42501', null, 'direct rating insert denied');
select throws_ok($q$insert into public.posted_diet_comments (diet_id, body) values (gen_random_uuid(), 'hi')$q$, '42501', null, 'direct comment insert denied');
reset role;
select is((select count(*)::int from information_schema.role_table_grants
           where grantee = 'anon' and table_schema = 'public'
             and table_name in ('posted_diets','posted_diet_items','posted_diet_ratings','posted_diet_comments',
                                'posted_diets_public','posted_diet_comments_public')), 0, 'anon has no grants on the new tables and views');
select is((select count(*)::int from information_schema.role_routine_grants
           where grantee = 'anon' and routine_name in ('publish_diet','unpublish_diet','rate_diet','comment_diet',
             'delete_diet_comment','copy_diet_to_plan','export_my_posted_diets','report_item','is_flagged')), 0, 'anon cannot execute the diet RPCs');
select is((select count(*)::int from information_schema.columns
           where table_schema = 'public' and table_name in ('posted_diets_public','posted_diet_comments_public')
             and column_name in ('author_id','user_id')), 0, 'the views carry no user id');
select throws_ok($q$insert into public.posted_diets (author_id, title, for_sex, diet_type, day_kcal, avg_protein_g, avg_fat_g, avg_carbs_g)
  values ((select user_id from public.profiles limit 1), 'Too low plan', 'male', 'veg', array[1499,1500,1500,1500,1500,1500,1500], 1, 1, 1)$q$,
  '23514', null, 'even a privileged insert cannot store a day below the floor (check constraint)');

-- ============ publish: gates ============
select tests.as_user(:'c');
select throws_ok(format($q$select public.publish_diet(public.zz_mk('male', array[2500,2500,2500,2500,2500,2500,2500]))$q$), 'P0001', 'ROLE_REQUIRED', 'role user cannot publish');
reset role;
select tests.as_user(:'f');
select throws_ok(format($q$select public.publish_diet(public.zz_mk('male', array[2500,2500,2500,2500,2500,2500,2500]))$q$), 'P0001', 'PUBLIC_PROFILE_REQUIRED', 'anonymous profile cannot publish');
reset role;
select tests.as_user(:'b');
select throws_ok(format($q$select public.publish_diet(public.zz_mk('male', array[2500,2500,2500,2500,2500,2500,2500]))$q$), 'P0001', 'ROLE_REQUIRED', 'no public profile cannot publish');
reset role;
select tests.as_user(:'d');
select throws_ok(format($q$select public.publish_diet(public.zz_mk('male', array[2500,2500,2500,2500,2500,2500,2500]))$q$), 'P0001', 'BANNED', 'banned user cannot publish');
reset role;
select tests.as_user(:'e');
select throws_ok(format($q$select public.publish_diet(public.zz_mk('male', array[2500,2500,2500,2500,2500,2500,2500]))$q$), 'P0001', 'FLAGGED', 'flagged author cannot publish');
reset role;

select tests.as_user(:'a');
select throws_ok($q$select public.publish_diet(public.zz_mk('male', array[1500,1500,1500,1499,1500,1500,1500]))$q$, 'P0001', 'BELOW_FLOOR', 'male day at 1499 kcal -> BELOW_FLOOR');
select is(public.zz_err($q$select public.publish_diet(public.zz_mk('male', array[1500,1500,1500,1499,1500,1000,1500]))$q$), 'BELOW_FLOOR|3,5', 'BELOW_FLOOR names the failing day indexes');
select throws_ok($q$select public.publish_diet(public.zz_mk('female', array[1200,1200,1200,1200,1199,1200,1200]))$q$, 'P0001', 'BELOW_FLOOR', 'female day at 1199 kcal -> BELOW_FLOOR');
select throws_ok($q$select public.publish_diet(public.zz_mk('male', array[2500,2500,2500,6001,2500,2500,2500]))$q$, 'P0001', 'ABOVE_MAX', 'day above the 6000 typo cap rejected');
select throws_ok($q$select public.publish_diet(jsonb_set(public.zz_mk('male', array[2500,2500,2500,2500,2500,2500,2500]), '{items}', (public.zz_mk('male', array[2500,2500,2500,2500,2500,2500,2500]) -> 'items') - 6))$q$, 'P0001', 'MISSING_DAYS', 'a day without items rejected');
select throws_ok($q$select public.publish_diet(public.zz_mk('male', array[2500,2500,2500,2500,2500,2500,2500], 'veg', 'Chicken week', '00000000-0000-4000-8000-0000000000f2'))$q$, 'P0001', 'DIET_MISMATCH', 'a nonveg-only food cannot be in a veg diet');
select throws_ok($q$select public.publish_diet(public.zz_mk('male', array[2500,2500,2500,2500,2500,2500,2500], 'jain'))$q$, 'P0001', 'DIET_MISMATCH', 'food without the jain tag rejected');
select throws_ok($q$select public.publish_diet(public.zz_mk('male', array[2500,2500,2500,2500,2500,2500,2500], 'veg', 'Plan', gen_random_uuid()::text))$q$, 'P0001', 'INVALID_FOOD', 'unknown food rejected');
select throws_ok($q$select public.publish_diet(public.zz_mk('male', array[2500,2500,2500,2500,2500,2500,2500], 'veg', 'Plan', 'not-a-uuid'))$q$, 'P0001', 'INVALID_INPUT', 'bad food id rejected');
select throws_ok($q$select public.publish_diet('{"title":"x"}'::jsonb)$q$, 'P0001', 'INVALID_INPUT', 'missing items rejected');
select throws_ok($q$select public.publish_diet(null)$q$, 'P0001', 'INVALID_INPUT', 'null payload rejected');
select throws_ok($q$select public.publish_diet(public.zz_mk('male', array[2500,2500,2500,2500,2500,2500,2500], 'veg', 'Plan chutiya'))$q$, 'P0001', 'BLOCKED_WORD', 'blocked word in title rejected');
select throws_ok($q$select public.publish_diet(public.zz_mk('male', array[2500,2500,2500,2500,2500,2500,2500], 'veg', 'ab'))$q$, 'P0001', 'INVALID_TITLE', 'short title rejected');
select throws_ok($q$select public.publish_diet(public.zz_mk('other', array[2500,2500,2500,2500,2500,2500,2500]))$q$, 'P0001', 'INVALID_INPUT', 'for_sex must be male or female');

-- boundary and client totals ignored
select lives_ok($q$select public.publish_diet(public.zz_mk('male', array[1500,1500,1500,1500,1500,1500,1500], 'veg', 'Floor plan'))$q$, 'male at exactly 1500 publishes (diet 1)');
select lives_ok($q$select public.publish_diet(public.zz_mk('male', array[2500,2500,2500,2500,2500,2500,2500], 'veg', 'Client lies plan') ||
  jsonb_build_object('day_kcal', jsonb_build_array(9999,9999,9999,9999,9999,9999,9999), 'kcal', 9999, 'avg_protein_g', 999))$q$, 'extra client totals are accepted but ignored (diet 2)');
select is((select day_kcal from public.posted_diets_public where title = 'Client lies plan'), array[2500,2500,2500,2500,2500,2500,2500]::numeric[], 'stored kcal is computed from foods');
select is((select avg_protein_g from public.posted_diets_public where title = 'Client lies plan'), 250.0::numeric, 'avg protein computed (2500 g x 10 / 100)');
select is((select description from public.posted_diets_public where title = 'Client lies plan'), 'a plan', 'description trimmed');
select lives_ok($q$select public.publish_diet(public.zz_mk('male', array[2500,2500,2500,2500,2500,2500,2500], 'veg', 'To be reported'))$q$, 'third diet publishes (diet 3)');
select throws_ok($q$select public.publish_diet(public.zz_mk('male', array[2500,2500,2500,2500,2500,2500,2500], 'veg', 'One too many'))$q$, 'P0001', 'RATE_LIMIT', 'fourth diet in 24 h -> RATE_LIMIT');
select is((select count(*)::int from public.posted_diet_items), 21, 'author sees the items of the 3 diets (7 each)');
select is((select name_snapshot from public.posted_diet_items limit 1), 'tdiet veg food', 'name snapshot comes from foods');
reset role;
select tests.as_user(:'h');
select lives_ok($q$select public.publish_diet(public.zz_mk('female', array[1200,1200,1200,1200,1200,1200,1200], 'veg', 'Female floor'))$q$, 'female at exactly 1200 publishes (H1)');
select lives_ok($q$select public.publish_diet(public.zz_mk('female', array[1700,1700,1700,1700,1700,1700,1700], 'veg', 'Light plan'))$q$, 'H2 1700 kcal');
select lives_ok($q$select public.publish_diet(public.zz_mk('male', array[3500,3500,3500,3500,3500,3500,3500], 'veg', 'Big plan'))$q$, 'H3 3500 kcal');
reset role;

-- ============ reads: two-user RLS ============
select tests.as_user(:'b');
select is((select count(*)::int from public.posted_diets_public), 6, 'B sees all 6 visible diets');
select is((select author_name from public.posted_diets_public where title = 'Floor plan'), 'Coach Asha', 'author name shown');
select is((select author_role from public.posted_diets_public where title = 'Floor plan'), 'trainer', 'author role shown');
select is((select author_role_verified from public.posted_diets_public where title = 'Floor plan'), false, 'role is not verified');
select is((select count(*)::int from public.posted_diet_items), 42, 'B sees the items of visible diets');
select throws_ok($q$update public.posted_diets set title = 'hacked'$q$, '42501', null, 'B cannot update posted diets');
select throws_ok($q$delete from public.posted_diets$q$, '42501', null, 'B cannot delete posted diets');
select throws_ok($q$delete from public.posted_diet_items$q$, '42501', null, 'B cannot delete items');
select throws_ok(format($q$select public.unpublish_diet(%L)$q$, (select id from public.posted_diets_public where title = 'Floor plan')), '42501', null, 'B cannot unpublish A diet');
reset role;

-- flagged viewer: zero rows from view, items, comments, and every write RPC refuses
select tests.as_user(:'e');
select is((select count(*)::int from public.posted_diets_public), 0, 'flagged viewer sees 0 diets');
select is((select count(*)::int from public.posted_diet_items), 0, 'flagged viewer sees 0 items');
select is((select count(*)::int from public.posted_diet_comments_public), 0, 'flagged viewer sees 0 comments');
select is((select count(*)::int from public.posted_diet_comments), 0, 'flagged viewer sees 0 own-comment rows');
select throws_ok($q$select public.rate_diet((select id from public.posted_diets limit 1), 5::smallint)$q$, '42501', null, 'flagged viewer cannot even select diet ids');
reset role;
-- flag the author A afterwards: A sees nothing, not even their own diets
update public.profiles set safety_flags = array['eating_disorder'] where user_id = :'a';
select tests.as_user(:'a');
select is((select count(*)::int from public.posted_diets_public), 0, 'a diet author who is flagged later sees 0 diets');
select throws_ok(format($q$select public.comment_diet(%L, 'hello')$q$, gen_random_uuid()), 'P0001', 'FLAGGED', 'flagged user cannot comment');
reset role;
update public.profiles set safety_flags = '{}' where user_id = :'a';
select tests.as_user(:'a');
select is((select count(*)::int from public.posted_diets_public where is_mine), 3, 'A sees own 3 diets again after the flag is cleared');
reset role;

-- hidden from others: anonymous profile, role user, banned author
update public.public_profiles set mode = 'anonymous' where user_id = :'a';
select tests.as_user(:'b');
select is((select count(*)::int from public.posted_diets_public where title = 'Floor plan'), 0, 'author who went anonymous: diet hidden from others');
reset role;
update public.public_profiles set mode = 'public', role = 'user' where user_id = :'a';
select tests.as_user(:'b');
select is((select count(*)::int from public.posted_diets_public where title = 'Floor plan'), 0, 'author who dropped the role: diet hidden from others');
reset role;
update public.public_profiles set role = 'trainer' where user_id = :'a';
insert into public.user_bans (user_id, reason) values (:'a', 'test');
select id as floor_id from public.posted_diets where title = 'Floor plan' \gset
select tests.as_user(:'b');
select is((select count(*)::int from public.posted_diets_public where title = 'Floor plan'), 0, 'banned author: diet hidden from others');
select throws_ok(format($q$select public.comment_diet(%L, 'hi')$q$, :'floor_id'), 'P0001', 'NOT_FOUND', 'cannot comment on a banned author diet');
reset role;
delete from public.user_bans where user_id = :'a';
select tests.as_user(:'a');
select throws_ok($q$select public.rate_diet(gen_random_uuid(), 3::smallint)$q$, 'P0001', 'NOT_FOUND', 'unknown diet NOT_FOUND');
reset role;

-- ============ ratings ============
select tests.as_user(:'b');
select throws_ok(format($q$select public.rate_diet(%L, 6::smallint)$q$, (select id from public.posted_diets_public where title = 'Floor plan')), 'P0001', 'INVALID_RATING', 'rating 6 rejected');
select lives_ok(format($q$select public.rate_diet(%L, 4::smallint)$q$, (select id from public.posted_diets_public where title = 'Floor plan')), 'B rates 4');
select lives_ok(format($q$select public.rate_diet(%L, 5::smallint)$q$, (select id from public.posted_diets_public where title = 'Floor plan')), 'B re-rates 5');
select is((select avg_rating from public.posted_diets_public where title = 'Floor plan'), 5.00::numeric, 'average follows the latest rating');
select is((select count(*)::int from public.posted_diet_ratings), 1, 'B sees own rating');
select throws_ok($q$update public.posted_diet_ratings set useful = 1$q$, '42501', null, 'ratings are not writable');
reset role;
select tests.as_user(:'i');
select lives_ok(format($q$select public.rate_diet(%L, 3::smallint)$q$, (select id from public.posted_diets_public where title = 'Floor plan')), 'I rates 3');
select is((select count(*)::int from public.posted_diet_ratings), 1, 'I sees only own rating');
reset role;
select tests.as_user(:'a');
select is((select count(*)::int from public.posted_diet_ratings), 0, 'A sees no ratings rows (aggregate only)');
select throws_ok(format($q$select public.rate_diet(%L, 5::smallint)$q$, (select id from public.posted_diets_public where title = 'Floor plan')), 'P0001', 'OWN_DIET', 'cannot rate own diet');
select is((select rating_count from public.posted_diets_public where title = 'Floor plan'), 2, 'rating_count 2');
reset role;

-- ============ comments ============
select tests.as_user(:'b');
select lives_ok(format($q$select public.comment_diet(%L, '  Great plan  ')$q$, (select id from public.posted_diets_public where title = 'Floor plan')), 'B comments');
select throws_ok(format($q$select public.comment_diet(%L, 'again')$q$, (select id from public.posted_diets_public where title = 'Floor plan')), 'P0001', 'RATE_LIMIT', 'second comment within 30 s -> RATE_LIMIT');
select is((select count(*)::int from public.posted_diet_comments), 1, 'B sees own comment row');
reset role;
update public.posted_diet_comments set created_at = now() - interval '1 minute';
select tests.as_user(:'b');
select throws_ok(format($q$select public.comment_diet(%L, 'what a chutiya plan')$q$, (select id from public.posted_diets_public where title = 'Floor plan')), 'P0001', 'BLOCKED_WORD', 'blocked word in comment rejected');
select throws_ok(format($q$select public.comment_diet(%L, '   ')$q$, (select id from public.posted_diets_public where title = 'Floor plan')), 'P0001', 'INVALID_COMMENT', 'empty comment rejected');
reset role;
select tests.as_user(:'a');
select is((select count(*)::int from public.posted_diet_comments_public), 1, 'A sees the comment through the view');
select is((select is_mine from public.posted_diet_comments_public), false, 'comment is not A''s');
select is((select count(*)::int from public.posted_diet_comments), 0, 'A cannot read the comments table rows of B');
select throws_ok(format($q$select public.delete_diet_comment(%L)$q$, (select id from public.posted_diet_comments_public)), '42501', null, 'A cannot delete B''s comment');
reset role;

-- ============ reports: 3 reporters hide a diet / a comment ============
select tests.as_user(:'b');
select throws_ok(format($q$select public.report_item(p_diet_id => %L, p_diet_comment_id => %L, p_reason => 'spam')$q$, gen_random_uuid(), gen_random_uuid()), 'P0001', 'INVALID_TARGET', 'exactly one target');
select lives_ok(format($q$select public.report_item(p_diet_id => %L, p_reason => 'spam')$q$, (select id from public.posted_diets_public where title = 'To be reported')), 'B reports diet 3');
select throws_ok(format($q$select public.report_item(p_diet_id => %L, p_reason => 'spam')$q$, (select id from public.posted_diets_public where title = 'To be reported')), 'P0001', 'ALREADY_REPORTED', 'same user cannot report twice');
select is((select count(*)::int from public.community_reports), 1, 'B sees own report');
reset role;
select tests.as_user(:'a');
select throws_ok(format($q$select public.report_item(p_diet_id => %L, p_reason => 'spam')$q$, (select id from public.posted_diets_public where title = 'To be reported')), 'P0001', 'OWN_ITEM', 'cannot report own diet');
reset role;
select tests.as_user(:'e');
select throws_ok(format($q$select public.report_item(p_diet_id => %L, p_reason => 'spam')$q$, gen_random_uuid()), 'P0001', 'FLAGGED', 'flagged user cannot report a diet');
reset role;
select tests.as_user(:'g');
select lives_ok(format($q$select public.report_item(p_diet_id => %L, p_reason => 'abuse')$q$, (select id from public.posted_diets_public where title = 'To be reported')), 'G reports diet 3');
reset role;
select tests.as_user(:'i');
select is((select count(*)::int from public.posted_diets_public where title = 'To be reported'), 1, 'still visible after 2 reports');
select lives_ok(format($q$select public.report_item(p_diet_id => %L, p_reason => 'other')$q$, (select id from public.posted_diets_public where title = 'To be reported')), 'I reports diet 3');
select is((select count(*)::int from public.posted_diets_public where title = 'To be reported'), 0, '3 reports hide the diet from others');
reset role;
select tests.as_user(:'a');
select is((select hidden from public.posted_diets_public where title = 'To be reported'), true, 'author still sees own hidden diet');
select is((select hidden_reason from public.posted_diets_public where title = 'To be reported'), 'reports', 'with the reason');
reset role;
-- comment reports
select tests.as_user(:'g');
select lives_ok(format($q$select public.report_item(p_diet_comment_id => %L, p_reason => 'abuse')$q$, (select id from public.posted_diet_comments_public)), 'G reports the comment');
reset role;
select tests.as_user(:'i');
select lives_ok(format($q$select public.report_item(p_diet_comment_id => %L, p_reason => 'abuse')$q$, (select id from public.posted_diet_comments_public)), 'I reports the comment');
reset role;
select tests.as_user(:'h');
select lives_ok(format($q$select public.report_item(p_diet_comment_id => %L, p_reason => 'abuse')$q$, (select id from public.posted_diet_comments_public)), 'H reports the comment');
select is((select count(*)::int from public.posted_diet_comments_public), 0, '3 reports hide the comment from others');
reset role;
select tests.as_user(:'b');
select is((select hidden from public.posted_diet_comments_public), true, 'commenter still sees own hidden comment');
reset role;

-- ============ copy_diet_to_plan ============
-- B: BMR 1625, TDEE 2519 -> allowed 1889.25 .. 3019 per day
select tests.as_user(:'b');
select throws_ok(format($q$select public.copy_diet_to_plan(%L, '2026-12-07')$q$, (select id from public.posted_diets_public where title = 'Floor plan')), 'P0001', 'OUT_OF_RANGE', '1500 kcal days are below B''s floor max(BMR 1625, 1500)');
select is(public.zz_err(format($q$select public.copy_diet_to_plan(%L, '2026-12-07')$q$, (select id from public.posted_diets_public where title = 'Floor plan'))), 'OUT_OF_RANGE|below_floor', 'reason below_floor');
select is(public.zz_err(format($q$select public.copy_diet_to_plan(%L, '2026-12-07')$q$, (select id from public.posted_diets_public where title = 'Light plan'))), 'OUT_OF_RANGE|over_deficit_cap', '1700 kcal: above floor 1625 but under the 25 % deficit cap');
select is(public.zz_err(format($q$select public.copy_diet_to_plan(%L, '2026-12-07')$q$, (select id from public.posted_diets_public where title = 'Big plan'))), 'OUT_OF_RANGE|over_surplus_cap', '3500 kcal: above TDEE + 500');
select throws_ok(format($q$select public.copy_diet_to_plan(%L, '2026-12-08')$q$, (select id from public.posted_diets_public where title = 'Client lies plan')), 'P0001', 'INVALID_WEEK', 'week must start on Monday');
select is((select count(*)::int from public.meal_plans), 0, 'nothing was copied by the failed attempts');
select lives_ok(format($q$select public.copy_diet_to_plan(%L, '2026-12-07')$q$, (select id from public.posted_diets_public where title = 'Client lies plan')), 'in-range diet copies');
select is((select count(*)::int from public.meal_plans where user_id = auth.uid() and deleted_at is null), 1, 'plan owned by B');
select is((select count(*)::int from public.meal_plan_items where user_id = auth.uid()), 7, '7 plan items for B');
select is((select sum(kcal)::numeric from public.meal_plan_items), 17500.0::numeric, 'item kcal computed from foods');
select is((select target_kcal from public.meal_plans), 2519, 'plan snapshot comes from B''s own targets row');
select is((select diet_type from public.meal_plans), 'nonveg', 'plan diet type is the viewer''s');
select lives_ok(format($q$select public.copy_diet_to_plan(%L, '2026-12-07')$q$, (select id from public.posted_diets_public where title = 'Client lies plan')), 'copying again replaces the plan');
select is((select count(*)::int from public.meal_plans where deleted_at is null), 1, 'still one live plan for the week');
select is((select count(*)::int from public.meal_plans where deleted_at is not null), 1, 'old plan soft-deleted');
select is((select count(*)::int from public.food_logs), 0, 'nothing is logged automatically');
select throws_ok(format($q$select public.copy_diet_to_plan(%L, '2026-12-14')$q$, (select id from public.posted_diets_public where title = 'To be reported')), 'P0001', 'NOT_FOUND', 'a hidden diet cannot be copied');
reset role;
select tests.as_user(:'g');
select throws_ok(format($q$select public.copy_diet_to_plan(%L, '2026-12-07')$q$, (select id from public.posted_diets_public where title = 'Client lies plan')), 'P0001', 'NO_TARGETS', 'viewer without targets cannot copy');
reset role;
select tests.as_user(:'a');
select is((select count(*)::int from public.meal_plans), 0, 'A sees none of B''s plans');
reset role;
-- hidden target (safety) -> no copy; flagged -> FLAGGED
insert into public.targets (user_id, date_from, kcal, protein_g, fat_g, carbs_g, source, hidden)
values (:'b', '2026-12-02', null, null, null, null, 'formula', true);
select tests.as_user(:'b');
select throws_ok(format($q$select public.copy_diet_to_plan(%L, '2026-12-14')$q$, (select id from public.posted_diets_public where title = 'Client lies plan')), 'P0001', 'NO_TARGETS', 'hidden targets cannot copy');
reset role;
delete from public.targets where user_id = :'b' and hidden;
update public.profiles set safety_flags = array['pregnancy'] where user_id = :'b';
select tests.as_user(:'b');
select throws_ok(format($q$select public.copy_diet_to_plan(%L, '2026-12-14')$q$, gen_random_uuid()), 'P0001', 'FLAGGED', 'flagged viewer cannot copy');
reset role;
update public.profiles set safety_flags = '{}' where user_id = :'b';

-- ============ review additions: constraint hardening, known viewer values, foods that change later ============
select tests.create_user('j@test.dev') as j \gset
select tests.create_user('k@test.dev') as k \gset
select tests.create_user('l@test.dev') as l \gset
insert into public.profiles (user_id, dob, sex, height_cm, activity, goal, physique_goal, diet_type, timezone, consent_version)
select u, case when u = :'j' then (current_date - interval '25 years 6 months')::date else '1990-01-01'::date end,
       'male', 180, 'moderate', 'maintain', 'general', 'nonveg', 'Asia/Kolkata', '2026-12-v6'
from (values (:'j'::uuid), (:'k'), (:'l')) t(u);
insert into public.public_profiles (user_id, display_name, mode, role) values
  (:'k', 'Coach Kay', 'public', 'trainer'), (:'l', 'Coach Ell', 'public', 'trainer');
-- J: male 65 kg, 180 cm, 25 y, moderate -> BMR 1655, TDEE 2565 (T-10 values): allowed 1923.75 .. 3065
insert into public.weights (user_id, date, kg) values (:'j', current_date, 65);
insert into public.targets (user_id, date_from, kcal, protein_g, fat_g, carbs_g, source)
values (:'j', current_date, 2565, 117, 65, 300, 'formula');
insert into public.foods (id, name, kcal_100g, protein_100g, fat_100g, carbs_100g, source, verified, diet_tags)
values ('00000000-0000-4000-8000-0000000000f3', 'tdiet changing food', 100, 1, 1, 1, 'test', true, array['veg']);

-- a NULL day (or a NaN) can never be stored, even by a privileged insert
select throws_ok(format($q$insert into public.posted_diets (author_id, title, for_sex, diet_type, day_kcal, avg_protein_g, avg_fat_g, avg_carbs_g)
  values (%L, 'Null day', 'male', 'veg', array[1500,1500,1500,1500,1500,1500,null]::numeric[], 1, 1, 1)$q$, :'k'),
  '23514', null, 'a NULL day kcal violates the check constraint');

select tests.as_user(:'k');
select lives_ok(format($q$select public.publish_diet(%L)$q$, public.zz_mk('male', array[1924,1924,1924,1924,1924,1924,3065], 'veg', 'Edge ok plan')), 'K publishes 1924..3065');
select lives_ok(format($q$select public.publish_diet(%L)$q$, public.zz_mk('male', array[1923,2000,2000,2000,2000,2000,2000], 'veg', 'Edge deficit plan')), 'K publishes a 1923 day');
select lives_ok(format($q$select public.publish_diet(%L)$q$, public.zz_mk('male', array[2000,2000,2000,2000,2000,2000,3066], 'veg', 'Edge surplus plan')), 'K publishes a 3066 day');
reset role;
select tests.as_user(:'l');
select lives_ok(format($q$select public.publish_diet(%L)$q$, public.zz_mk('male', array[2000,2000,2000,2000,2000,2000,2000], 'veg', 'Changing food plan', '00000000-0000-4000-8000-0000000000f3')), 'L publishes a plan on a food that changes later');
reset role;
select tests.as_user(:'j');
select lives_ok(format($q$select public.copy_diet_to_plan(%L, '2026-12-07')$q$, (select id from public.posted_diets_public where title = 'Edge ok plan')), 'known values: 1924 and 3065 are inside J''s limits (BMR 1655, TDEE 2565)');
select is(public.zz_err(format($q$select public.copy_diet_to_plan(%L, '2026-12-07')$q$, (select id from public.posted_diets_public where title = 'Edge deficit plan'))), 'OUT_OF_RANGE|over_deficit_cap', 'known values: 1923 < 2565 x 0.75 = 1923.75');
select is(public.zz_err(format($q$select public.copy_diet_to_plan(%L, '2026-12-07')$q$, (select id from public.posted_diets_public where title = 'Edge surplus plan'))), 'OUT_OF_RANGE|over_surplus_cap', 'known values: 3066 > 2565 + 500');
select lives_ok(format($q$select public.copy_diet_to_plan(%L, '2026-12-14')$q$, (select id from public.posted_diets_public where title = 'Changing food plan')), 'changing-food plan copies while its foods are unchanged');
reset role;
update public.foods set kcal_100g = 60 where id = '00000000-0000-4000-8000-0000000000f3'; -- live day = 1200 kcal now
select tests.as_user(:'j');
select is(public.zz_err(format($q$select public.copy_diet_to_plan(%L, '2026-12-21')$q$, (select id from public.posted_diets_public where title = 'Changing food plan'))), 'OUT_OF_RANGE|below_floor', 'a food whose kcal dropped after publishing is gated on its live kcal, not the stored snapshot');
reset role;
select is((select count(*)::int from public.meal_plans where user_id = :'j' and week_start = '2026-12-21'), 0, 'and no plan was created for it');

-- ============ export, unpublish, cascade ============
select tests.as_user(:'a');
select is(jsonb_array_length(public.export_my_posted_diets() -> 'posted_diets'), 3, 'export: A''s 3 diets');
select is(jsonb_array_length(public.export_my_posted_diets() -> 'posted_diet_items'), 21, 'export: A''s 21 items');
select is((public.export_my_posted_diets() -> 'posted_diets' -> 0) ? 'author_id', false, 'export carries no author_id');
select lives_ok(format($q$select public.unpublish_diet(%L)$q$, (select id from public.posted_diets_public where title = 'To be reported')), 'A unpublishes diet 3');
select is((select count(*)::int from public.posted_diets_public where title = 'To be reported'), 0, 'unpublished diet gone');
reset role;
select tests.as_user(:'b');
select is(jsonb_array_length(public.export_my_posted_diets() -> 'posted_diet_ratings'), 1, 'export: B''s rating');
select is(jsonb_array_length(public.export_my_posted_diets() -> 'posted_diet_comments'), 1, 'export: B''s comment');
select is(jsonb_array_length(public.export_my_posted_diets() -> 'posted_diets'), 0, 'export: B has no diets');
reset role;
select is((select rating_count from public.posted_diets where title = 'Floor plan'), 2, 'rating_count before deleting a rater');
delete from auth.users where id = :'i';
select is((select rating_count from public.posted_diets where title = 'Floor plan'), 1, 'deleting a rater lowers the aggregate');
delete from auth.users where id = :'b';
select is((select count(*)::int from public.posted_diet_comments), 0, 'deleting the commenter removes the comment');
select is((select count(*)::int from public.posted_diet_ratings), 0, 'and the rating');
delete from auth.users where id = :'a';
select is((select count(*)::int from public.posted_diets where title in ('Floor plan', 'Client lies plan', 'To be reported')), 0, 'deleting the author removes the diets');
select is((select count(*)::int from public.posted_diet_items where diet_id not in (select id from public.posted_diets)), 0, 'and their items');
select is((select count(*)::int from public.community_reports where diet_id is not null or diet_comment_id is not null), 0, 'and the reports about them');
select is((select count(*)::int from public.posted_diets), 7, 'other authors'' diets stay (A kept none of its own; H 3, K 3, L 1)');

select * from finish();
rollback;
