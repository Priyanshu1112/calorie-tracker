# Data retention (DPDP storage limitation)

| Data | Kept | Mechanism |
| --- | --- | --- |
| Account and all its rows | Until the user deletes the account, or 3 years without use | `delete-account` function; `inactivity` function (daily 02:00 UTC) |
| Soft-deleted rows (`deleted_at` set) | 30 days, then hard-deleted | `public.purge_soft_deleted()` (daily 01:30 UTC) |
| Inactive account (`last_active_at` older than 3 years) | One notice email, erased 48 h later unless the user opens the app | `inactivity` function; `touchActive()` clears `inactivity_notice_at` |
| Database backups | 30 days | `.github/workflows/backup.yml` (weekly, age-encrypted, artifact `retention-days: 30`) |
| `deletion_log` | Forever; holds only a sha256 hash of the user id and a timestamp, no personal data | Written by the service role on every erase |
| Access logs | Supabase log retention for the current plan. Author exports them monthly to private storage until on a plan that keeps 1 year | Manual |

Notes
- Until the inactivity notice email is configured (`RESEND_API_KEY` unset), no notice is sent, none is recorded, and so no inactive account is erased. The function only logs how many are waiting.
- Backups are encrypted to the Author's age public key. The private key lives in the Author's password manager; a lost key means unreadable backups.
- A user who deletes their account stays in backups for at most 30 days.
