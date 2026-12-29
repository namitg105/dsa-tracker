# DSA OS

A personal practice and revision tracker for Striver’s A-to-Z sheet. The app runs locally and keeps a history of your attempts. A Supabase database and Google Sheets are optional.

## 1. Launch on Windows

**Already set up?** Open PowerShell and run the following from the existing Desktop clone.

```powershell
cd C:\Users\gnami\Desktop\dsa-tracker
npm.cmd start
```

Open **[http://127.0.0.1:4173](http://127.0.0.1:4173)**. If it already opens, the server is running. Keep the terminal open while using it. Press Ctrl+C to stop. Use the same address and browser profile each time. A different port, browser, or hostname has its own storage.

**First launch or after a code update** requires [Node.js 24](https://nodejs.org/) and npm. Install [Git](https://git-scm.com/downloads) if cloning. On a new computer, open PowerShell in the folder where you want the project and run these commands once.

```powershell
git clone https://github.com/namitg105/dsa-tracker.git
cd dsa-tracker
git switch feature/practice-workspace
```

The app is on that feature branch. If you downloaded a ZIP, extract it and open PowerShell in the folder containing package.json. For an existing clone, skip cloning. From the project directory run:

```powershell
node -v
npm.cmd ci
npm.cmd run build
npm.cmd start
```

The build creates dist. A missing page or a 404 usually means you need to build first. After an update, close all tabs for the app and reopen it so the new service worker can take over. If PowerShell blocks npm.ps1, use npm.cmd as shown. On macOS or Linux, use npm instead of npm.cmd.

**Updating an existing clone:** Export a JSON backup first. Check git status for your own edits, then run git pull --ff-only on feature/practice-workspace. Repeat the install and build commands above. No environment variables or accounts are needed for local practice.

## 2. Set up your first session

1. Enter your display name, time zone, available study days, weekday and weekend minutes, and placement date. Leave the dates empty for a flexible plan. Choose **Save and continue** or **Skip setup**. You can change everything in Settings.
2. Open **A-to-Z Sheet**. The [official syllabus](https://takeuforward.org/strivers-a2z-dsa-course/strivers-a2z-dsa-course-sheet-2/) snapshot contains 453 practice questions across 20 sections. Lessons and contests have their own filters. Click a title to open Take U Forward or use the LeetCode link when available.
3. For prior work, choose **Completed on** and **Mark done**. For several questions, select them or use **Select visible**, then **Mark selected**. Check the visible count before confirming. **Unmark** removes the manual mark. A mark earns Pass 1 and makes recall due the next day. It adds no time, streak or attempt. [Catalog rules](A2Z.md)
4. Open **Today** and choose **Start today’s session**. Open the problem in a separate tab, work in your editor and use the scratchpad for your reasoning. Pause and resume as needed. Reloading preserves the timer. Use **Finish attempt** to record the result, difficulty, confidence, mistake and reminder.
5. Expand **Time, verification and detailed notes** for a past date, duration, notes or assisted reconstruction. Mark a genuine failed attempt as meaningful to count it toward practice. A video alone earns no completion. Use Ctrl+Enter to save.
6. Tomorrow, open **Revision queue**. Try to recall before revealing clues. Use **Again**, **Hard**, **Good** or **Easy**. A reveal records assistance. Choose **Full re-solve** for a qualifying independent attempt. Pass 2 requires a separate blind full success after the configured gap, normally seven days. [Revision rules](REVISION_ALGORITHM.md)

## 3. Find your way around

| View | How to use it |
| --- | --- |
| Today | See the next task, pace and due reviews. Choose a 15-minute session, recovery, exam, intensive, placement or revision-only mode. |
| A-to-Z Sheet | Search or filter by section and status. Review starts a blind session now. Review later queues it for today. |
| Problem library | Add an individual question, bookmark or park it, search notes, save a filter or import CSV/Excel. Download a template in Import curriculum. Preview before committing. Leave primary unchecked for an extra sheet. |
| Problem details | Open a problem from the library. Inspect the timeline and learning history. Correct or remove an erroneous entry, or reschedule a review. |
| Patterns and Algorithms | Open a starter entry or add your own. Save recognition cues, invariants, code and mistakes. Pin representative problems and record notebook reviews. |
| Mistake journal and Explain it back | Record an error, its cause and prevention. Mark it resolved or practice again. Open Explain it back from Patterns to write and rate an explanation. |
| Weekly and Monthly review | Work through the generated lists, check items as you finish and save a reflection. These views generate their queues when opened. |
| Mock interview | Choose a pool, duration and set size. Work until the displayed deadline, rate all ten skills and save. |
| Analytics, Calendar and Placement planner | Check actual activity, results by pattern and the projected completion date. Adjust study time, breaks and pass order in Settings. |
| Search | Press Ctrl+K to find a page or problem. On mobile, use the menu button. |

## 4. Protect and move your data

The browser's IndexedDB is the primary store. Use **Backups → Complete JSON** regularly. Keep a private copy outside the browser. CSV and Excel are useful for reading or analysis. JSON is the restore format.

To move to another device, export JSON on the first one. On the second, use **Backups**, select the file, check the preview and choose **Replace workspace**. This replaces local data after starting a download of the existing workspace. Verify the attempt count and pass totals. A browser storage reset can erase your local data.

If two tabs conflict, use the recovery download on the stale tab before reloading. Compare the exports and keep the correct version. The app does not merge simultaneous changes.

## 5. Connect a remote PostgreSQL database

DSA OS uses **Supabase Auth and PostgreSQL** for optional versioned backups. A plain PostgreSQL connection string cannot be entered in the browser. The app uploads only when you explicitly choose **Back up this device**. This is also the source for Google Sheets.

1. Create a dedicated project in [Supabase](https://supabase.com/dashboard). Keep its database password in a password manager.
2. Open **SQL Editor → New query**. Copy the entire [migration](supabase/migrations/202612290001_workspace_versions.sql) into the editor and run it once on the new project. Confirm that workspace_versions and automation_events exist in public and have row-level security enabled. Enable the Data API for public if needed.
3. Under **Authentication**, enable email/password sign-in. Add and confirm a dedicated user under Users. Disable public sign-ups for this personal project.
4. From **Connect** or **Settings → API Keys**, copy the project URL and publishable key. A legacy anon key is also supported. Never paste the database password, service_role key or secret key into the app. [Supabase key guide](https://supabase.com/docs/guides/getting-started/api-keys)
5. Open **Integrations**. Enter the HTTPS project origin, for example https://your-project.supabase.co, the public key, and your Auth user's email and password. Select **Connect**.
6. Verify the displayed account and choose **Back up this device**. Confirm the upload. **Check latest version** should show version 1 and its timestamp. Each future upload creates another complete snapshot. A snapshot is limited to 8 MiB.
7. To retrieve a copy, choose **Download cloud backup**, then restore it through Backups. If an upload conflicts, download the cloud version and compare it with your local JSON before creating another version. Login expires on refresh or token expiry. Reconnect when needed.

## 6. Connect Google Sheets

Sheets receives a **one-way copy of the latest uploaded Supabase snapshot**. It does not read your browser directly. You need the database from step 5, a Google account and a private GitHub repository with Actions enabled.

1. In [Google Cloud Console](https://console.cloud.google.com/), create or select a project and enable the **Google Sheets API**.
2. Go to **IAM & Admin → Service Accounts**. Create a service account with no project-wide role. Under **Keys → Add key → Create new key**, select JSON. Keep the file outside the repository. If your organization blocks key creation, use local Excel exports or ask its administrator. [Google key setup](https://cloud.google.com/iam/docs/keys-create-delete)
3. Create a new empty spreadsheet dedicated to DSA OS. Share it as **Editor** with the service account's client_email from the JSON file. Keep general access restricted. Copy the spreadsheet ID between /d/ and /edit in its URL.
4. In GitHub, go to **Settings → Secrets and variables → Actions**. Add the repository variables and secrets below. Use the **Secrets** tab for the credentials. Do not put them in a commit or the frontend.

| Repository variables | Value |
| --- | --- |
| SUPABASE_URL | Your project HTTPS origin |
| AUTOMATION_ENABLED | true |
| SHEETS_ENABLED | true |
| TELEGRAM_ENABLED | false unless you explicitly configure notifications |

| Repository secrets | Value |
| --- | --- |
| SUPABASE_ANON_KEY | Supabase publishable or legacy anon key |
| DSA_EMAIL and DSA_PASSWORD | Dedicated Supabase Auth login, as two secrets |
| GOOGLE_SERVICE_ACCOUNT | Entire service-account JSON, including the private key |
| SPREADSHEET_ID | The spreadsheet ID |

5. Upload a backup from **Integrations**. The [automation workflow](.github/workflows/automation.yml) must exist on the repository's **default branch** for scheduled and manual GitHub runs. This repository's main branch currently lacks the app. After reviewing and merging the feature branch, choose **Actions → Personal learning automation → Run workflow**. [GitHub manual workflow instructions](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/manually-run-a-workflow)
6. Check the run summary for **Sheets updated rows**. The spreadsheet should contain 13 managed tabs, including Dashboard, All Problems, Attempt History, Revision Queue, notebooks, passes and settings. Changes on managed tabs can be replaced on the next sync. Other tabs remain untouched.
7. The workflow runs approximately every two hours. Upload a fresh cloud snapshot after practice. To sync sooner, run the workflow manually. To pause it, set AUTOMATION_ENABLED to false. If the job returns 403, check sharing and API access. For 429, retry later. A missing cloud workspace means the account has no uploaded version.

For a spreadsheet without cloud setup, use **Backups → Excel workbook** and import the downloaded workbook into Google Sheets yourself. This is a separate point-in-time copy.

## 7. Install, deploy and maintain

The app can cache its assets for offline use after the first online load. External problem websites still require internet access. Use the browser's Install app or Add to Home Screen option when available. For phone access, deploy the built dist folder to a trusted HTTPS static host and restore your JSON on that origin. See [deployment and recovery](DEPLOYMENT.md), [automation and Telegram setup](automation/SETUP.md), [maintenance](MAINTENANCE.md) and [security](SECURITY.md).

Local use costs ₹0. Check provider quotas before enabling optional services. The project requires no AI subscriptions or API keys.

## 8. Test the project

From the project root with dependencies installed:

```powershell
npx.cmd prettier --check .
npm.cmd run lint
npm.cmd run check
npm.cmd test
npm.cmd run db
npm.cmd run build
$env:DSA_BROWSER_CHANNEL="msedge"
npm.cmd run e2e
```

The browser tests start their own preview on port 4191. For Chromium, install it with npx playwright install chromium and leave DSA_BROWSER_CHANNEL unset. Use [testing results](TESTING.md) and [current limitations](IMPLEMENTATION_STATUS.md) to distinguish local, mocked and hosted checks.

## Architecture and credits

```mermaid
flowchart LR
  Browser --> IndexedDB
  Browser --> Engine[Deterministic planner]
  Browser --> Export[JSON CSV Excel]
  Browser -->|Manual backup| Supabase
  Supabase --> Actions[Optional scheduled workflow]
  Actions --> Sheets
  Actions --> Telegram
```

Native JavaScript, CSS, IndexedDB, a service worker and optional PostgreSQL. Excel support uses [SheetJS CE](SHEETJS-LICENSE.txt). The notebook and recall workflow draw on Striver’s pattern strategy and the revision approach attributed to Nancy Solanki in the project brief. [Learning science](LEARNING_SCIENCE.md) · [Roadmap](ROADMAP.md) · [Contributing](CONTRIBUTING.md)

[Today](docs/screenshots/today.png) · [Mobile](docs/screenshots/mobile-today.png) · [Practice](docs/screenshots/practice.png) · [Planner](docs/screenshots/planner.png)
