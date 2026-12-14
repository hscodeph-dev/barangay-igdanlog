# Fix: Gallery and Tournament admin screens were blank

## Cause
The Super Admin sidebar said "Gallery" and "Tournaments", but the screens were registered under other names
("Photo Management", "Tournament Management"). Clicking the sidebar item found no screen, so the page was empty.
Four more sidebar items had the same problem (Projects & Programs, Teams & Players, Match Scheduling, Match Results,
Standings & Brackets) and SK Corner had no admin screen.

## What changed
- **Gallery** opens the photo screen. **Tournaments** opens the tournament screen.
- **Projects & Programs** opens the projects screen.
- **Teams & Players, Match Scheduling, Match Results, Standings & Brackets** open the tournament screen. Teams, results and
  standings are managed on each tournament's page.
- **SK Corner** opens the public SK page.
- An item with no screen yet (SK Information, Backup & Maintenance) now shows "This screen is not available yet" instead of a blank page.
- A new test checks that every sidebar item opens a screen, so this cannot happen silently again.

## Why an uploaded image does not show on the public page
Uploading saves the photo as a **draft**. Only published photos appear on the public gallery. The steps are:
1. In the photo list, use **Submit**.
2. Use **Approve**. (The Super Admin can approve and publish their own work.)
3. Use **Publish**.
The photo then appears on the public site.

## Install
Replace `src/lib/cms/registry.ts`, `src/lib/dashboard-config.ts`, `src/components/dashboards/section-page.tsx`. Add
`tests/unit/sidebar-screens.test.ts`. Then run `npm run lint`, `npx tsc --noEmit`, `npm run build`, `npx vitest run`, and redeploy.
No database change.

## Tests actually run
- Database check: the Super Admin can see draft photos and tournaments; drafts are not public until published.
- Unit: 27 test files pass, including the sidebar-screens test. Type check, lint and build pass.
- Not checked in a browser: please open Gallery and Tournaments, upload a photo, then Submit, Approve and Publish it.

## Options
If you want uploads to publish straight away for the Super Admin, tell me and I'll add a "Save and publish" option.
