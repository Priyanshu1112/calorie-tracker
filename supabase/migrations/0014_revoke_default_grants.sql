-- Supabase gives anon/authenticated every privilege on new public tables. RLS does not cover
-- TRUNCATE, REFERENCES or TRIGGER, so TRUNCATE alone would let any signed-in user wipe a table.

-- 1. Shared read-only catalogue: clients may only read (foods; exercises was done in 0013).
revoke insert, update, delete, truncate, references, trigger on public.foods from anon, authenticated;
revoke select on public.foods from anon;

-- 2. Every public table: nobody on the client needs TRUNCATE, REFERENCES or TRIGGER.
--    (select/insert/update/delete on user tables stay: RLS policies use them.)
do $$
declare t record;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('revoke truncate, references, trigger on public.%I from anon, authenticated', t.tablename);
  end loop;
end $$;

-- 3. anon has no RLS policy anywhere (all policies are "to authenticated"), so drop its grants.
do $$
declare t record;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('revoke all on public.%I from anon', t.tablename);
  end loop;
end $$;
