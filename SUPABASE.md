# Connect your economics notebook to Supabase

Highlights, typed notes and checkpoint colours save in your browser immediately. A Supabase project lets your signed-in account sync them across devices.

## Set up your project once

1. Open the [Supabase Dashboard](https://supabase.com/dashboard) and select your existing Enterprise project. Both sites can use the same project. Economics uses the separate `economics_study_entries` table and `economics_apply_study_entries` function. The sites share the project’s authentication and usage limits.
2. In **SQL Editor**, open a new query and run the contents of [supabase-setup.sql](supabase-setup.sql). This creates the study table and its private, per-user access policies.
3. In **Authentication → Users**, use the Enterprise email-and-password account if you already have one. If needed, add an email account for the economics site.
4. In **Notebook → Supabase sync → Supabase project settings**, enter your **Project URL** and **Publishable key** from the Supabase project’s connection settings. Use the public value beginning with `sb_publishable_`. The app also accepts a legacy `anon` key.
5. Sign in. If you made notes before signing in, select **Bring local work into this account** to add them to the synced notebook. Wait for **Synced**.

On a second device, enter the same public project settings and sign in to the same account. For a deployment with pre-filled settings, put these public values in `study-config.js` before deploying. The app sends your password to the configured Supabase authentication endpoint and retains a session, so you can sign back in after a refresh or open the site across pages.

## Backups and sync

- **Saved on this device** means browser storage is available. **Synced** means the account has saved its pending changes to Supabase.
- Offline changes sync when you return online and your session is valid. You can also use **Sync now**.
- Use **Download backup** to keep a copy of your checkpoints, highlights and notes. Use **Restore a backup** to merge a saved file. The backup contains your study data and excludes authentication details.
- Keep the default read/write policies from the SQL. They limit data to the signed-in owner. Use the setup with a publishable key. Keep database credentials, secret keys and service-role keys private.

[Supabase project keys](https://supabase.com/docs/guides/api/api-keys) · [Password-based sign-in](https://supabase.com/docs/guides/auth/passwords) · [Row-level security](https://supabase.com/docs/guides/database/postgres/row-level-security)
