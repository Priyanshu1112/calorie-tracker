-- T-26: DPDP retention jobs. Soft-deleted rows are hard-deleted after 30 days; accounts inactive
-- for 3 years get a notice and are erased 48 h later by the `inactivity` Edge Function.
alter table public.profiles add column inactivity_notice_at timestamptz;

-- Children before parents so foreign keys do not block the purge. A row that is still referenced
-- (foreign_key_violation) is skipped for this run and retried the next day.
create or replace function public.purge_soft_deleted() returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare t text;
begin
  foreach t in array array[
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

select cron.schedule('purge-soft-deleted', '30 1 * * *', 'select public.purge_soft_deleted()');

-- Daily 02:00 UTC call of the inactivity function (same Vault pattern as T-24; locally the
-- secrets do not exist, so the subselects are null and the job does nothing).
select cron.schedule('inactivity', '0 2 * * *', $$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'inactivity_url'),
    headers := jsonb_build_object('x-reminders-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'reminders_secret'), 'content-type','application/json'),
    body := '{}'::jsonb);
$$);
