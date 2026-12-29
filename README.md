# DSA OS

[![Verification](https://github.com/namitg105/dsa-tracker/actions/workflows/ci.yml/badge.svg)](https://github.com/namitg105/dsa-tracker/actions/workflows/ci.yml)

A personal practice planner that remembers every attempt and helps you return after a break.

![Today with synthetic practice data](docs/screenshots/today.png)

[Mobile](docs/screenshots/mobile-today.png) · [Practice](docs/screenshots/practice.png) · [Placement planner](docs/screenshots/planner.png)

## Start locally

Install Node.js 24 LTS and Git. From PowerShell in your Desktop folder, run these commands for a fresh checkout. If you already have the clone, start with the directory command.

```powershell
git clone https://github.com/namitg105/dsa-tracker.git
cd dsa-tracker
git switch feature/practice-workspace
npm ci
npm run build
npm start
```

Open http://127.0.0.1:4173. Keep the same browser profile and address to access your data. Use Ctrl+C to stop the server. After the initial load, the installed app can work offline. The local server serves static files on loopback.

## Practice

Set availability and a deadline or skip setup. The six starter examples are a small selection. Use Problem library → Import curriculum to download a CSV or Excel template, paste titles and links, or preview an authorized export. Keep stable IDs when updating. Omitted problems remain in the library. A primary import replaces the starter selection in progress totals. The [official sheet](https://takeuforward.org/prep-hub/strivers-a2z-dsa-sheet) is the curriculum reference. The app includes no scraped statements or editorial solutions.

Open Today, solve externally, finish the timer and record a short reflection. A failed attempt can count toward practice when marked meaningful. Review tomorrow without revealing notes. A separate independent blind full solve can qualify for the second pass after seven days. See [scheduling](REVISION_ALGORITHM.md) and [research](LEARNING_SCIENCE.md). Pattern representatives and periodic reviews draw on Striver’s approach and the revision strategy attributed to Nancy Solanki in the project brief.

## Architecture

```mermaid
flowchart LR
  Browser --> IndexedDB
  Browser --> Engine[Deterministic JavaScript planner]
  Browser --> Export[JSON CSV Excel]
  Browser -->|Explicit upload| Supabase
  Supabase --> Actions[Optional GitHub Actions]
  Actions --> Sheets
  Actions --> Telegram
```

The static ES module app uses native browser controls, a service worker and IndexedDB. A versioned snapshot keeps history together. The local-first design supports a single browser profile and no credentials. Optional PostgreSQL backups use authenticated owner-scoped snapshots. SheetJS CE 0.20.3 handles Excel. See [license](SHEETJS-LICENSE.txt).

[Deployment and recovery](DEPLOYMENT.md) · [Cloud setup](automation/SETUP.md) · [Status](IMPLEMENTATION_STATUS.md) · [Roadmap](ROADMAP.md) · [Contributing](CONTRIBUTING.md)

## Verification

Run npm run lint, npm run check, npm test, npm run db and npm run build. Install Chromium with npx playwright install chromium, then run npm run e2e. On Windows, set $env:DSA_BROWSER_CHANNEL="msedge" to use Edge. See [testing](TESTING.md).
