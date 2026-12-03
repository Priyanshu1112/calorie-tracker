# Personal data breach procedure (DPDP Act, 2023)

Keep a timestamped log (UTC) of every step below in a private document.

## 1. Detect
Sources: Supabase/Sentry alerts, unusual auth or function logs, a user or researcher report, a leaked key. Write down when and how it was noticed.

## 2. Contain (first hour)
1. Rotate the Supabase `anon` and `service_role` keys and the database password (Supabase dashboard, Settings, API and Database). Update Edge Function secrets with `npx supabase secrets set`.
2. Revoke all sessions (Supabase dashboard, Authentication: sign out all users / rotate the JWT secret).
3. Disable the affected Edge Function (`npx supabase functions delete <name>`) or remove its Vault secret/cron job.
4. Rotate `REMINDERS_SECRET`, `RESEND_API_KEY`, VAPID keys and the GitHub `SUPABASE_DB_URL` secret if they may be exposed. Treat the age private key as compromised only if it left the password manager.
5. Preserve evidence: export the relevant logs before they roll off.

## 3. Assess
Record: which tables and fields were exposed (profiles hold date of birth, sex, height, weight; food and body logs), how many users, since when, whether data was only read or also changed, and the likely harm. Health data is sensitive, so assume high risk unless shown otherwise.

## 4. Notify (within 72 hours of becoming aware)
- The Data Protection Board of India, via the channel it prescribes, with the nature, scope, timing, likely impact and the measures taken.
- Every affected user, by email, without delay.

Template: Data Protection Board
> Subject: Personal data breach notification, Physique Coach
> We became aware of a personal data breach on [date, time UTC]. Nature: [what happened]. Data affected: [categories]. Approximate number of users: [n]. Likely consequences: [text]. Measures taken: [containment steps]. Contact: [Author name, email].

Template: affected users
> Subject: Security notice about your Physique Coach account
> On [date] we found that [what happened]. The data involved: [categories, for example email, date of birth, weight and food logs]. What we did: [steps]. What you can do: [for example change passwords you reused elsewhere]. You can delete your account at any time in the app (Settings). Questions: [email].

## 5. Record and review
Keep the timeline, the assessment, copies of both notifications and the fixes. Within a week write down the root cause and what prevents a repeat.
