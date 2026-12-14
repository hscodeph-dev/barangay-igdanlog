# Phase 16.2.3 - Shared CMS components and sidebar navigation

## What this phase does
- The sidebar items for Announcements, News & Updates and Events open a working module inside the
  existing dashboard layout (same sidebar, top bar and palette).
- Each module has: a list (search, status filter, pagination), a New form, an Edit form, a read-only
  view, workflow buttons (Submit, Approve, Reject with reason, Publish, Return to draft, Archive, Delete)
  with confirmation dialogs, and a History panel.
- Dashboard quick actions "Create Announcement", "Add News" and "Create Event" open the New form.
- Every other sidebar item now shows an honest "not available yet, planned for Phase 16.2.x" page
  instead of an empty placeholder. Dashboard module cards show "Open module" or the planned phase.
- Writes go through `cms_save` and `cms_transition` from Phase 16.2.2, using the signed-in user's session.
  No privileged key is used.

## Install order
1. Phase 16.2.2 must already be applied (`202612130001_cms_foundation.sql`).
2. Run `supabase/migrations/202612140001_cms_staff_names.sql` in the Supabase SQL Editor. It shows
   the names of creators and reviewers to other staff, and returns only id and full name for active accounts.
3. Copy the `src`, `supabase`, `tests` folders and `vitest.config.mts` into the project, overwriting the
   six `[section]/page.tsx` files and `dashboard-shell.tsx` / `section-page.tsx`.
4. Add the test runner once: `npm install -D vitest`
5. Run: `npm run lint`, `npx tsc --noEmit`, `npm run build`, `npx vitest run`

Note: if you changed `dashboard-shell.tsx` or `section-page.tsx` after the admin-navigation fix, this
package replaces them. Keep your own changes in a backup first.

## Known limits (be aware)
- The Phase 16.1 CMS pages under `/admin/cms` are still in the project. They are not linked from the
  sidebar any more. They will be removed once every module has its 16.2.x screen.
- Only Announcements, News & Updates and Events are working modules in this phase. Services, Projects,
  Programs, Officials, SK, Tournaments, Gallery, Documents, Contact, Users, and Customization are later phases.
- Image and PDF upload fields are not in these forms yet (Phase 16.2.8).
- Publish date: the form uses Philippine time and stores it with +08:00.
- The "Open on website" link and public cache refresh depend on the public pages' existing 60-second
  revalidation plus the paths listed in each module.

## Tests actually run
- `npx vitest run`: **39 unit tests passed, 0 failed** (workflow permissions, scheduling, form parsing,
  Philippine time conversion, error mapping, module allow-list, query escaping, pagination clamping).
- Database tests on a local PostgreSQL 16 test database with Supabase stand-ins: earlier suite **192 passed,
  0 failed**, and staff-name tests **S1 to S7 passed** (suspended/pending accounts excluded, only id and name returned).
  The migration was applied twice and rolled back and re-applied with no errors.
- `npx tsc --noEmit`: passed. `npx eslint src tests`: passed. `npm run build`: passed (dummy Supabase values).

## Not tested yet (be honest)
- No browser test was run. I have not clicked through these screens as a signed-in user.
- Not tested against your real Supabase project, real sessions, or real MFA.
- Responsive layout and the dashboard's visual match with your reference images were not checked in a browser.

## Rollback
- Code: restore your previous copies of the six route files and the two dashboard files (keep a backup).
- Database: run `202612140001_cms_staff_names_rollback.sql`. This only removes the staff-name function.

## GitHub
```powershell
git add src supabase tests vitest.config.mts package.json package-lock.json README_PHASE_16_2_3.md
git commit -m "feat(cms): shared CMS components and working Announcements, News and Events modules"
git push origin main
```
