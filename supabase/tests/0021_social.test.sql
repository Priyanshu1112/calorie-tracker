begin;
\ir _helpers.psql
select plan(60);

select tests.create_user('a@test.dev') as a \gset
select tests.create_user('b@test.dev') as b \gset
select tests.create_user('c@test.dev') as c \gset
select tests.create_user('d@test.dev') as d \gset
select tests.create_user('e@test.dev') as e \gset
select tests.create_user('f@test.dev') as f \gset

-- A, B, D, E have consent v6; C has only v5 (and v10 sorts correctly: tested via E below)
insert into public.profiles (user_id, dob, sex, height_cm, activity, goal, physique_goal, diet_type, timezone, consent_version)
values (:'a', '1995-05-05', 'male', 180, 'moderate', 'gain', 'aesthetic', 'nonveg', 'Asia/Kolkata', '2026-12-v6'),
       (:'b', '1995-05-05', 'male', 180, 'moderate', 'gain', 'aesthetic', 'nonveg', 'Asia/Kolkata', '2026-12-v6'),
       (:'c', '1995-05-05', 'male', 180, 'moderate', 'gain', 'aesthetic', 'nonveg', 'Asia/Kolkata', '2026-12-v5'),
       (:'d', '1995-05-05', 'male', 180, 'moderate', 'gain', 'aesthetic', 'nonveg', 'Asia/Kolkata', '2026-12-v6'),
       (:'e', '1995-05-05', 'male', 180, 'moderate', 'gain', 'aesthetic', 'nonveg', 'Asia/Kolkata', '2026-12-v10'),
       (:'f', '1995-05-05', 'male', 180, 'moderate', 'gain', 'aesthetic', 'nonveg', 'Asia/Kolkata', '2026-12-v6');

-- ============ privileges ============
reset role;
select tests.as_user(:'b');
select throws_ok($q$truncate public.follows$q$, '42501', null, 'truncate follows denied');
select throws_ok($q$update public.follows set followee_id = followee_id$q$, '42501', null, 'follows has no update');
select throws_ok($q$select public.search_profiles(' z ')$q$, 'P0001', 'INVALID_QUERY', '1-char (padded) query rejected');
reset role;
select is((select count(*)::int from information_schema.role_table_grants
           where grantee = 'anon' and table_schema = 'public' and table_name = 'follows'), 0, 'anon has no grants on follows');
select is((select count(*)::int from information_schema.role_routine_grants
           where grantee = 'anon' and routine_name in ('search_profiles','profile_counts','profile_dishes','export_my_follows')), 0, 'anon cannot execute the social RPCs');

-- ============ public_profiles: modes, consent, role ============
reset role;
select tests.as_user(:'a');
select lives_ok($q$insert into public.public_profiles (display_name) values ('Asha Fit')$q$, 'A creates a profile (default anonymous)');
select is((select mode from public.public_profiles where user_id = auth.uid()), 'anonymous', 'default mode is anonymous');
select is((select role from public.public_profiles where user_id = auth.uid()), 'user', 'default role is user');
select is((select role_verified from public.public_profiles where user_id = auth.uid()), false, 'role_verified defaults to false');
select throws_ok($q$update public.public_profiles set role_verified = true$q$, '42501', null, 'A cannot set role_verified');
select throws_ok($q$insert into public.public_profiles (display_name, role_verified) values ('Sneaky', true)$q$, '42501', null, 'cannot insert role_verified');
select throws_ok($q$update public.public_profiles set public_consent_at = now()$q$, '42501', null, 'A cannot write public_consent_at');
select throws_ok($q$update public.public_profiles set role = 'wizard'$q$, '23514', null, 'invalid role rejected');
select throws_ok($q$update public.public_profiles set bio = repeat('x', 161)$q$, '23514', null, 'bio longer than 160 rejected');
select throws_ok($q$update public.public_profiles set bio = 'what a chutiya'$q$, 'P0001', 'BLOCKED_WORD', 'blocked word in bio rejected');
select lives_ok($q$update public.public_profiles set role = 'trainer', bio = 'Strength coach'$q$, 'A sets role trainer and bio');
select is((select role_verified from public.public_profiles where user_id = auth.uid()), false, 'role stays unverified');
select lives_ok($q$update public.public_profiles set mode = 'public'$q$, 'A turns public mode on (consent v6)');
select isnt((select public_consent_at from public.public_profiles where user_id = auth.uid()), null, 'public_consent_at set by the server');

-- consent v5 cannot go public; v10 can (numeric comparison)
reset role;
select tests.as_user(:'c');
select lives_ok($q$insert into public.public_profiles (display_name) values ('Old Consent')$q$, 'C creates anonymous profile');
select throws_ok($q$update public.public_profiles set mode = 'public'$q$, 'P0001', 'CONSENT_REQUIRED', 'v5 consent cannot turn public mode on');
reset role;
select tests.as_user(:'e');
select lives_ok($q$insert into public.public_profiles (display_name, mode) values ('Ten Consent', 'public')$q$, 'consent v10 counts as at least v6');

-- B: anonymous at first, A (public) is visible
reset role;
select tests.as_user(:'b');
select lives_ok($q$insert into public.public_profiles (display_name) values ('Bhai Bro')$q$, 'B creates anonymous profile');
select is((select count(*)::int from public.public_profiles where user_id = :'a'), 1, 'B sees A (public)');
select is((select count(*)::int from public.public_profiles where user_id = :'c'), 0, 'B does not see C (anonymous)');
with u as (update public.public_profiles set bio = 'hacked' where user_id = :'a' returning 1) select is((select count(*)::int from u), 0, 'B cannot update A');
select is((select count(*)::int from public.search_profiles('asha')), 1, 'search finds public A');
select is((select role from public.search_profiles('asha')), 'trainer', 'search returns the role');
select is((select count(*)::int from public.search_profiles('old consent')), 0, 'search never returns anonymous C');
select is((select count(*)::int from public.search_profiles('asha', 'dietitian')), 0, 'role filter excludes other roles');
select is((select count(*)::int from public.search_profiles('asha', 'trainer')), 1, 'role filter matches');
select is((select count(*)::int from public.search_profiles('%%')), 0, 'LIKE wildcards are escaped');

-- ============ follows ============
select lives_ok(format($q$insert into public.follows (followee_id) values (%L)$q$, :'a'), 'B follows public A');
select throws_ok(format($q$insert into public.follows (followee_id) values (%L)$q$, :'a'), '23505', null, 'duplicate follow rejected');
select throws_ok(format($q$insert into public.follows (followee_id) values (%L)$q$, :'c'), '42501', null, 'cannot follow an anonymous profile');
select throws_ok(format($q$insert into public.follows (follower_id, followee_id) values (%L, %L)$q$, :'a', :'e'), '42501', null, 'cannot insert with follower_id = A');
reset role;
select tests.as_user(:'a');
select throws_ok(format($q$insert into public.follows (followee_id) values (%L)$q$, :'a'), '23514', null, 'cannot follow self');
select is((select count(*)::int from public.follows), 0, 'A (the followee) cannot read B''s edge');
select is((select followers from public.profile_counts(:'a')), 1, 'A has 1 follower via the RPC');
select lives_ok(format($q$insert into public.follows (followee_id) values (%L)$q$, :'e'), 'A follows E (public)');
reset role;
select tests.as_user(:'d');
select is((select count(*)::int from public.follows), 0, 'D sees none of the A/B/E edges');
with dl as (delete from public.follows returning 1) select is((select count(*)::int from dl), 0, 'D cannot delete other edges');
select is((select count(*)::int from public.profile_counts(:'c')), 0, 'profile_counts empty for an anonymous profile');
select is((select followers from public.profile_counts(:'a')), 1, 'D can read A''s public counts');
select is((select following from public.profile_counts(:'a')), 1, 'A follows 1');

-- A's edge A->E cannot be deleted by B
reset role;
select tests.as_user(:'b');
with dl as (delete from public.follows where follower_id = :'a' returning 1) select is((select count(*)::int from dl), 0, 'B cannot delete A''s follow');

-- anonymous switch hides A everywhere and clears consent
reset role;
select tests.as_user(:'a');
select lives_ok($q$update public.public_profiles set mode = 'anonymous'$q$, 'A switches to anonymous');
select is((select public_consent_at from public.public_profiles where user_id = auth.uid()), null, 'switching to anonymous clears public_consent_at');
reset role;
select tests.as_user(:'b');
select is((select count(*)::int from public.public_profiles where user_id = :'a'), 0, 'B no longer sees A');
select is((select count(*)::int from public.profile_counts(:'a')), 0, 'counts hidden once anonymous');
select throws_ok(format($q$insert into public.follows (followee_id) values (%L)$q$, :'c'), '42501', null, 'still cannot follow an anonymous profile');

-- export: followee side shows no ids
reset role;
select tests.as_user(:'e');
select is((select jsonb_array_length(public.export_my_follows())), 1, 'E export has the follower edge');
select is((public.export_my_follows()->0) ? 'follower_id', false, 'export does not reveal who follows E');

-- ============ banned ============
reset role;
insert into public.user_bans (user_id, reason) values (:'d', 'test'), (:'e', 'test');
reset role;
select tests.as_user(:'d');
select throws_ok(format($q$insert into public.follows (followee_id) values (%L)$q$, :'e'), '42501', null, 'banned user cannot follow');
reset role;
select tests.as_user(:'b');
select is((select count(*)::int from public.search_profiles('ten consent')), 0, 'search never lists banned users');
select is((select count(*)::int from public.public_profiles where user_id = :'e'), 0, 'banned public profile is not visible');

-- ============ rate limit (100 / 24 h) ============
reset role;
insert into auth.users (id, instance_id, aud, role, email, encrypted_password, created_at, updated_at, raw_app_meta_data, raw_user_meta_data)
select gen_random_uuid(), '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'bulk' || i || '@test.dev', '', now(), now(), '{}', '{}'
from generate_series(1, 101) i;
insert into public.follows (follower_id, followee_id)
select :'b', id from auth.users where email like 'bulk%@test.dev' order by email limit 99;
reset role;
select tests.as_user(:'b');
select throws_ok(format($q$insert into public.follows (followee_id) values (%L)$q$, :'a'), 'P0001', 'RATE_LIMIT', 'more than 100 follows in 24 h is rejected');
-- unfollow + refollow must not reset the limit (the log outlives the edge)
delete from public.follows where follower_id = :'b';
select throws_ok(format($q$insert into public.follows (followee_id) values (%L)$q$, :'a'), 'P0001', 'RATE_LIMIT', 'unfollowing does not reset the 24 h follow limit');
reset role;
select is((select count(*)::int from information_schema.role_table_grants
           where grantee in ('anon','authenticated') and table_schema = 'public' and table_name = 'follow_log'), 0, 'follow_log is not reachable by clients');

-- ============ cascade ============
reset role;
insert into public.public_profiles (user_id, display_name, mode, public_consent_at) values (:'f', 'Dee Public', 'public', now());
insert into public.follows (follower_id, followee_id) values (:'a', :'f'), (:'f', :'a');
delete from auth.users where id = :'f';
select is((select count(*)::int from public.follows where follower_id = :'f' or followee_id = :'f'), 0, 'deleting a user removes edges in both directions');

select * from finish();
rollback;
