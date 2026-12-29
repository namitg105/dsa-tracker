# Testing

Node 24 on Windows. Run npm ci followed by the commands below.

- npm test — 32 passed, including mock provider requests, scheduling, import, workbook, backup and notebook checks.
- npm run db — PGlite migration passed with emulated Supabase roles, two synthetic users, immutable snapshots and unique version checks.
- npm run lint and npm run check — passed ESLint rules and JavaScript parsing. This is a JavaScript project with no TypeScript compilation.
- npm run build — 19 assets built. npm audit --audit-level=high reported zero vulnerabilities in npm dependencies. The vendored spreadsheet library is outside npm audit.
- npm run e2e — six Edge tests passed using DSA_BROWSER_CHANNEL=msedge. The first run exposed an outdated test assumption about conceptual recall. Explicit full re-solving now qualifies the first pass. A stale preview also caused a missing button. Tests now require a fresh server.
- CI configured for Chromium. Hosted CI, live accounts, accessibility audit and multi-device conflict testing remain unverified.

Use DSA_SCREENSHOTS=1 for synthetic captures. Never use a personal profile in tests.

## Regression coverage

Desktop and mobile navigation checked all sidebar pages at 1366 and 390 pixels. Tested mock interview persistence, notebook editing, marking the official sheet, offline attempt logging, malformed backup rejection, stale-tab conflict protection and simulated Supabase upload, download and unavailable database responses. Sheets mocks verify RAW values, grid expansion and revision-only rows. Hosted providers require separate account verification.
