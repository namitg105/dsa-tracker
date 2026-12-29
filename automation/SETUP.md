# Optional cloud backup, Sheets and Telegram

## Create your database and account

1. Sign in to Supabase, select a Free organization, and create a dedicated project. Save its database password in your password manager.
2. In SQL Editor, run the migration in `supabase/migrations/` once on this new project. Follow the filename order for future migrations. Check that both public tables show RLS enabled. Enable the Data API for the public schema if it is disabled.
3. In Authentication, enable email/password authentication. Create and confirm your own user under Users, then disable public sign-ups for a personal installation. Use a dedicated password. Copy the project HTTPS URL and publishable or legacy anon key from the project's Connect dialog.
4. In DSA OS, open Integrations. Enter the project URL, public key, email and password. Choose **Back up this device** and verify the displayed account. A unique owner/revision key rejects stale writes. Each confirmed upload inserts a new immutable version. Use **Check latest version** after a conflict, then download both versions and inspect them before publishing a newer snapshot.
5. **Download cloud backup** retrieves validated JSON for the ordinary restore preview. To recover an older version, select its payload in the Supabase table editor and export the JSON object. Keep an offline portable copy. After exporting all versions, deleting the dedicated account cascades its cloud rows. Local browser data remains under your control.

The database is a versioned secondary copy of a single local browser workspace. Signing in never implicitly imports or uploads records. A connected session lives in memory until refresh, disconnect, or token expiry. Reconnect after a 401. Use a separate browser profile for each person on a shared computer. Private session and password fields are excluded from workspace backups. The scheduled worker reads uploaded versions and cannot see offline changes awaiting upload.

## Enable a scheduled job

In your private GitHub repository, open **Settings / Secrets and variables / Actions**. Add repository variables and secrets below. Keep Actions spending within the included allowance. Enable Actions in the repository, then manually run **Personal learning automation** on the default branch. The workflow must first be merged into the default branch. Configure at least one integration before enabling the scheduler.

| Repository variables | Value |
|---|---|
| AUTOMATION_ENABLED | true to enable the workflow |
| SUPABASE_URL | Project HTTPS origin |
| SHEETS_ENABLED | true only when the destination spreadsheet is ready |
| TELEGRAM_ENABLED | true only after explicitly choosing to receive a real message |
| REMINDER_HOUR | Local hour, 0–23; falls back to the uploaded setting, then 8 |
| QUIET_FROM / QUIET_TO | Local hours; defaults to 21 and 7 |

| Repository secrets | Value |
|---|---|
| SUPABASE_ANON_KEY | Publishable or legacy anon key |
| DSA_EMAIL / DSA_PASSWORD | Email and password for the dedicated app user |
| GOOGLE_SERVICE_ACCOUNT | Entire service-account JSON for Sheets |
| SPREADSHEET_ID | ID from the destination sheet URL |
| TELEGRAM_TOKEN / TELEGRAM_CHAT_ID | Dedicated bot token and your private chat ID |

For a non-GitHub scheduler, supply the same environment variables to Node 24 and run `node automation/run.js`. The CLI respects the individual integration switches. GitHub schedules the workflow every two hours at minute 23 UTC. The next eligible run catches up today's plan after a delay. The job never sends a backlog of messages. To pause all jobs, change AUTOMATION_ENABLED to false. The local app continues recomputing its plan.

## Connect Google Sheets

1. Open Google Cloud Console and choose a project you own. Enable the Google Sheets API. Create a service account under IAM & Admin. It needs no project-level role.
2. Create a JSON credential for that account. Copy it directly into GOOGLE_SERVICE_ACCOUNT. Keep the original in a protected location outside the repository.
3. Create a **new empty spreadsheet dedicated to DSA OS**. Share it as Editor with the service account's client_email. Keep sharing restricted. Copy the string between /d/ and /edit in its URL to SPREADSHEET_ID.
4. Set SHEETS_ENABLED to true, back up the device in DSA OS, then run the workflow. Inspect the generated problem, attempt, notebook, mistake, review, progress and settings tabs. Review dates follow the configured time zone. The job reads current values, compares rows, then patches changed cells and blanks removed cells. A network interruption can leave a partial sheet until the next successful run. Personal notes are transmitted as literal RAW values. Manual changes on managed tabs are replaced at the next run. Other tabs stay untouched.
5. Check the Actions summary and the latest synced event in automation_events. To force another sync, use **Run workflow**. A 403 generally requires checking spreadsheet sharing and API enablement. For a 429, wait and retry.

[Google Sheets input modes](https://developers.google.com/workspace/sheets/api/reference/rest/v4/ValueInputOption)

## Connect Telegram

1. Use Telegram's official @BotFather to create your own bot with /newbot. Save its token as TELEGRAM_TOKEN. Open a **private** chat with the bot and send /start.
2. From a private local shell, load the token from your password manager into TELEGRAM_TOKEN and query updates. In PowerShell run `(Invoke-RestMethod ("https://api.telegram.org/bot" + $env:TELEGRAM_TOKEN + "/getUpdates")).result.message.chat | Select-Object id,type`. Set TELEGRAM_CHAT_ID to your own private chat ID. Avoid sharing command output.
3. Set REMINDER_HOUR and quiet hours. Publish your latest workspace snapshot. When ready for real delivery, set TELEGRAM_ENABLED to true. Run the workflow after the target hour and outside quiet hours. An empty daily plan suppresses the message.
4. A unique user/day reservation prevents duplicates. If delivery fails after reservation, inspect the private chat and automation_events. An uncertain record suppresses further sends for that date. Only clear an individual reservation manually after confirming non-delivery. This prioritizes avoiding duplicates over guaranteed delivery. Morning reminders are implemented. Evening and dedicated weekly/monthly messages remain future work.

[Telegram Bot API](https://core.telegram.org/bots/api#sendmessage)

## Storage, security and limits

The snapshot's owner defaults to the authenticated UUID. Two RLS policies isolate reads and inserts. Database uniqueness rejects competing writes to the same version. Client roles cannot update or delete historical versions. Event reservations use a separate owner/key primary key and allow status updates. Server-side integration credentials live in GitHub Actions secrets. A row is limited to 8 MiB; monitor cumulative database usage because every backup is a complete version. Review snapshots and download portable copies before considering retention changes. For project migration, create a new project, apply migrations, create your account and upload restored JSON. [Supabase RLS documentation](https://supabase.com/docs/guides/database/postgres/row-level-security)

The target cost is ₹0 within provider quotas. Supabase Free currently lists two active projects, 500 MB of database storage per project and pausing after approximately a week of inactivity. Restore a paused project in its dashboard or use local backups. Check current quotas before enrolling. [Supabase pricing](https://supabase.com/pricing)

GitHub Free normally includes 2,000 private-repository hosted minutes per month. The two-hour schedule starts up to 372 jobs in a 31-day month and shares your quota with regression tests and other projects. Scheduled events run from the default branch, may be delayed or dropped, and may be disabled in inactive public repositories. Disable paid usage or configure a stop-usage budget for the relevant product. Review account billing settings before activation. [GitHub Actions billing](https://docs.github.com/en/billing/concepts/product-billing/github-actions) · [Scheduled workflow behavior](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule)

## Verification status

Mock integration tests cover authenticated requests, version conflicts, spreadsheet retries, formula-safe writes, provider failures, quiet hours and notification deduplication. Execute `node --test automation/run.test.js`. Hosted Supabase, Google Sheets and Telegram were not contacted by the integration tests. Before storing real progress, use synthetic records in a disposable project, restore a cloud backup, repeat a scheduled job, and sign in as a second user to verify row isolation.

The migration also passed an actual disposable PostgreSQL execution through PGlite 0.3.15. The harness creates synthetic Supabase auth roles and claim context, applies the SQL, checks two-user isolation and anonymous denial, rejects duplicate versions, and verifies that authenticated users cannot delete history. Hosted Supabase authentication and network configuration still require live verification. Reproduce in PowerShell:

```powershell
$env:PGLITE_PREFIX = Join-Path ([System.IO.Path]::GetTempPath()) 'dsa-os-migration-check'
npm install --prefix $env:PGLITE_PREFIX --ignore-scripts --no-audit --no-fund @electric-sql/pglite@0.3.15
node automation/verify-migration.js
```

