# Development instructions

Read this file, README.md, IMPLEMENTATION_STATUS.md, ROADMAP.md, relevant GitHub issues, branch, status and recent commits before changes. Preserve user data and unrelated edits. Resume from the status file.

The static JavaScript app uses app.js for navigation, engine.js for deterministic rules, practice.js and knowledge.js for UI, storage.js for IndexedDB and automation/ for optional services. Keep personal exports, secrets, sessions and generated files out of Git. Never overwrite attempts on review. Preserve IDs, timestamps, explicit corrections and portable recovery. Add forward-only SQL migrations and verify RLS with disposable users.

Start from updated main on a short feature/, fix/, docs/ or test/ branch. Use separate worktrees for parallel work. Write focused Conventional Commits, inspect diffs and push tested increments. Open a PR with rationale, tests, screenshots, migration risks and rollback. Respect protections and wait for checks before merging. Update status, changelog and docs. Run npm ci, npx prettier --check ., npm run lint, npm run check, npm test, npm run db, npm run build and npm run e2e. See TESTING.md. Verify real practice and restore paths before claiming completion.
