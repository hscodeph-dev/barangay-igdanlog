# Phase 16.2.4 (part 1): Homepage sections and Barangay Information

## Status: PART 1 ONLY
Done: homepage sections (13) and Barangay Information (6 sections) are working modules with
draft, review, publish, revert and archive, preview, history, order and show/hide.

NOT done yet in this subphase (planned as "16.2.4 part 2"):
- Homepage items: featured announcements, news, events, tournaments, projects, programs,
  quick facts (statistics), photo highlights and emergency information lists.
- Officials management (the Barangay Officials list and its ordering).
- Population statistics, community facilities and achievements (these live on the About page).
- Image upload (Phase 16.2.8). Image fields accept a path only for now.
- Restore a previous version from the history (history is recorded; restore is not yet a button).
- A true visual preview of the public page. "Preview" shows the draft text in the admin screen.

## Install
1. Run the migration in the Supabase SQL Editor: `supabase/migrations/202612150001_homepage_about_cms.sql`.
   Safe to run twice. (Requires Phase 16.2.2 and 16.2.3 to be applied.)
2. Copy `src`, `supabase` into the project, replacing the listed files:
   - `src/lib/cms/registry.ts`, `workflow.ts`, `messages.ts`
   - `src/app/admin/cms-actions.ts`
   - `src/components/dashboards/section-page.tsx`
   - new: `src/components/cms/keyed-sections.tsx`
   - tests: `tests/unit/keyed.test.ts`, `tests/unit/messages.test.ts`
3. Run: `npm run lint`, `npx tsc --noEmit`, `npm run build`, `npx vitest run`.

## What the rules do (database)
- Editing the TEXT of a published homepage section or item moves it back to draft, so unreviewed edits
  never go live. Showing, hiding and reordering do not change the text, so they keep it published.
- Reordering uses one database function that swaps two neighbours in one transaction, after checking
  the user has website management rights.
- Barangay Information follows the review flow: the creator submits, a different Barangay Admin
  approves and publishes. Editing a published section first needs it returned to draft.
- Each section key can exist only once. Unknown keys are refused.

## Tests actually run
- Database: **233 passed, 0 failed** (all earlier suites plus 41 new Phase 16.2.4 checks), on a local
  PostgreSQL 16 test database with Supabase stand-ins. The new migration was applied twice, rolled back
  and re-applied with no errors.
- Unit: all test files pass (`npx vitest run`).
- `tsc --noEmit`, `eslint` and `npm run build` pass.

## Not tested (be honest)
- No browser or signed-in test of these screens.
- Not run against the real Supabase project.

## Rollback
- Database: run `202612150001_homepage_about_cms_rollback.sql` (removes the trigger and the reorder function).
- Code: restore the previous copies of the replaced files.

## GitHub
git add src supabase tests README_PHASE_16_2_4.md
git commit -m "feat(cms): homepage sections and Barangay Information management (part 1)"
git push origin main
