# Dashboard redesign (all six roles)

Install AFTER Phase 16.2.11. No database changes: the figures read the existing tables with each user's own
session, so every role sees only what its permissions allow.

## What changed
- **Sidebar**: grouped menu as before, with the active page highlighted and a count badge on Content Approvals
  (items waiting for review).
- **Top bar**: unread notification count, and the signed-in account with its role and a Sign out button.
  (The search box was removed: there is no search behind it.)
- **Home page** (each role sees its own version):
  - Greeting by time of day (Philippine time), name, and the live clock.
  - Stat cards with real counts for the modules the role can use. Officials, editors and SK officials see counts
    of their own items.
  - Content overview chart (or "My submission status" for drafters), upcoming events, pending approvals or
    "waiting for review" items.
  - Recent announcements, quick actions (only those with a working screen), and recent approval activity.

## Left out on purpose (no real data behind them)
- **Website visitors chart, website analytics, and the "last 30 days" selector.** The project has no analytics source.
  Showing numbers would invent them, which the project rules forbid. They can be added once an analytics source
  (for example Vercel Analytics) is connected.
- **System status panel.** It would need real health checks; none are connected yet.
- **"Tournament overview" donut and "ongoing tournaments" list.** They can be added using the tournament tables.

## Install
Copy `src` into the project:
- new: `src/lib/dashboard-home.ts`, `src/components/dashboards/dashboard-home.tsx`, `src/styles/dashboard-v2.css`,
  `tests/unit/dashboard-home.test.ts`
- replaced: `src/components/dashboards/dashboard-shell.tsx`

Then run `npm run lint`, `npx tsc --noEmit`, `npm run build`, `npx vitest run`.

## Tests actually run
- Unit: all 15 test files pass, including the greeting by time of day.
- `tsc --noEmit`, `eslint`, `npm run build`: pass.
- Database: unchanged in this phase (last full run 483 passed).

## Not tested (be honest)
- No browser or signed-in look at the new layout. Please check each role on desktop and on a phone.
- Sidebar group names follow the existing configuration (for example MAIN, CONTENT MANAGEMENT). The reference
  images also show COMMUNITY, WEBSITE MANAGEMENT and APPROVALS groups; those need a configuration change, which I
  can make next.

## Rollback
Restore the previous `dashboard-shell.tsx` and delete the new files.

## GitHub
git add src tests README_DASHBOARD_REDESIGN.md
git commit -m "feat(dashboard): redesigned dashboard layout for all roles (live figures only)"
git push origin main
