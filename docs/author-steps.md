# Author steps (manual, outside the repo)

## T-26 DPDP jobs + encrypted backups
1. SQL: `select vault.create_secret('https://<project>.supabase.co/functions/v1/inactivity', 'inactivity_url');` (`reminders_secret` already exists from T-24).
2. `npx supabase functions deploy inactivity --no-verify-jwt` (same as send-reminders); `REMINDERS_SECRET` already set.
3. Before launch: `npx supabase secrets set RESEND_API_KEY=... RESEND_FROM="Physique Coach <no-reply@<your-domain>>"` (verified Resend domain). Until then no notice is sent and no inactive account is erased.
4. GitHub repo secrets `SUPABASE_DB_URL` (session/direct pooler URL) and `AGE_PUBLIC_KEY`; generate with `age-keygen`, keep the private key in a password manager (lost key = lost backups).
5. Run the "Encrypted backup" workflow once manually, download the artifact, then: `age -d -i key.txt backup.dump.age > b.dump && pg_restore -l b.dump | head`
6. Export Supabase access logs monthly (see docs/retention.md).
