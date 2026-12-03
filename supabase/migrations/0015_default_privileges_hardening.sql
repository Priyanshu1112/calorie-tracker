-- Future-proofing for 0014: Supabase's default ACLs grant anon/authenticated everything on every NEW
-- public table, sequence and function. Remove the dangerous parts so a forgotten revoke cannot
-- re-open the hole. (RLS does not cover TRUNCATE/REFERENCES/TRIGGER; anon has no policies anyway.)
-- Applies to objects created by the migration role (postgres), i.e. all our migrations.
-- New tables still get select/insert/update/delete for authenticated; narrow them per table.

alter default privileges in schema public revoke truncate, references, trigger on tables from anon, authenticated;
alter default privileges in schema public revoke all on tables from anon;
alter default privileges in schema public revoke all on sequences from anon;
alter default privileges in schema public revoke execute on functions from anon;

-- Existing objects: anon needs no sequence or function access (functions already revoked explicitly
-- per the supabase-db rules, except the set_updated_at trigger helper).
revoke all on all sequences in schema public from anon;
revoke execute on all functions in schema public from anon;
