# Deployment and recovery

## Static hosting

The Verify workflow deploys the existing fluxfarmer-dsa project after checks pass on main. Pull requests run checks only. For setup, create a Cloudflare token limited to this account with Account → Cloudflare Pages → Edit. Add the token and account ID as repository Actions secrets named CLOUDFLARE_API_TOKEN and CLOUDFLARE_ACCOUNT_ID. Keep the token out of Git and chat. Confirm the Pages production branch is main. After merging, check the deploy job and refresh https://dsa.fluxfarmer.dev/ twice. To retry, run Verify on main. For rollback, revert the change on main or use the previous production deployment in Pages.

The active Pages project is fluxfarmer-dsa. Use the existing project for production uploads. Verify a normal refresh and an offline reload on the custom domain. The service worker caches the directory URL because Pages redirects index.html. If an older worker blocks navigation, hard refresh once and allow the new worker to install.

Use the local setup in README. Run npm run build. Upload only dist to a static HTTPS host. For Cloudflare Pages, create a Pages project with Direct Upload, choose a project name and upload dist. Alternatively, link the private GitHub repository and choose the tested branch, no framework, npm run build, output dist and Node 24. Use the same production origin for updates. A different URL has different browser storage. [Pages limits](https://developers.cloudflare.com/pages/platform/limits/)

Open the site, check Today, refresh and use the browser's Install app option or Add to Home Screen. Wait for the first online load to finish before going offline. External problem sites require connectivity. Static hosting serves the app publicly to anyone with the address. Practice data stays within your profile unless you explicitly upload or export it. Use a trusted hosting account and a dedicated origin.

## Backup and migration

Use Backups → Complete JSON before changing browsers, clearing site data, deploying or restoring. Keep a second encrypted copy outside the device. CSV and Excel are for analysis. To restore, pick JSON, check counts and matching attempts, then confirm replacement. A download of the current workspace starts first. Verify your attempt timeline and pass totals afterwards. Use a separate browser profile for a recovery drill. If a second tab reports a conflict, export its data before reloading and reconcile the two copies manually.

To move hosts, deploy the same build elsewhere and restore JSON on the new origin. For a failed deployment, roll back to the previous working build via your host. Close all tabs and reopen to activate a waiting service worker. Avoid clearing browser storage until you have checked a backup. If browser storage is blocked, allow site data. Private browsing may discard history after closing.

## Optional services

The local app requires no API keys or paid AI. See [automation setup](automation/SETUP.md) for the SQL migration, account, Sheets and Telegram. Use only a public Supabase key in the browser. Upload after practicing so the scheduled worker sees recent changes. Download the cloud version and restore explicitly on another device. Disable the workflow variable AUTOMATION_ENABLED to stop jobs. Check Actions logs and the automation_events table for failures. A reserved delivery may require manual inspection before retrying.

The target is ₹0 within free quotas. Monitor storage, Actions minutes and hosting usage. Free services can change and pause. Local use has no service subscription.

## First week

1. Open A-to-Z and mark previously solved problems. Attempt one problem and write one observation.
2. Recall yesterday's approach before opening your notes. Record the missing step.
3. Practice a related problem. Compare the invariant with the first.
4. Try a blind revision and explain the time complexity aloud.
5. Review recurring mistakes and add one prevention rule.
6. Use a short session if busy. Choose two examples for a pattern.
7. Open Weekly review, split the session into blocks and export JSON. Start eligible second passes after the configured gap.
