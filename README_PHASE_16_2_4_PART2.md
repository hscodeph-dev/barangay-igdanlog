# Phase 16.2.4 (part 2): Homepage lists, Officials, facilities, achievements, population

## Status
Phase 16.2.4 now covers: homepage sections, homepage lists (announcements, news, events, tournaments,
projects, programs, quick facts, photo highlights, emergency information), Barangay Information
sections, Officials (with committees), Community Facilities, Achievements and Population Statistics.

Still not done (for later subphases):
- Image and PDF upload (Phase 16.2.8). Image fields take a path only.
- Restoring an older version from history (history is recorded, restore is not a button yet).
- A true public-page preview. The admin "Preview" shows the draft text only.
- Creating and editing committees (the committee list is read-only in this package; add committees
  through the Supabase SQL Editor for now).
- Organizational chart.
- Homepage lists: items can be ordered by a number, but there is no drag-and-drop.

## Install (run in order, after parts 1 and the earlier phases)
1. Supabase SQL Editor: run `supabase/migrations/202612160001_officials_committees_cms.sql`.
   Safe to run twice. Position and link checks are added "not valid": they check new and changed rows only.
2. Copy `src` into the project. Replaces these files:
   - `src/lib/cms/registry.ts`, `workflow.ts`, `forms.ts`, `data.ts`, `messages.ts`
   - `src/lib/dashboard-config.ts` (adds Population Statistics, Community Facilities, Achievements,
     Officials and Homepage Lists to the sidebar for the roles that need them)
   - `src/components/cms/cms-table.tsx`, `record-view.tsx`, `cms-module.tsx`
   - `src/app/admin/cms-actions.ts`
   - new: `src/components/cms/committee-panel.tsx`
   - tests: `tests/unit/lists.test.ts`, `tests/unit/messages.test.ts`, `tests/unit/keyed.test.ts`
3. Run `npm run lint`, `npx tsc --noEmit`, `npm run build`, `npx vitest run`.

## What changed in behaviour
- Editing the text of a published homepage list item returns it to draft (the database does this).
- Officials: the position must match the group (the database and the form both check it).
  The group cannot be changed after creation.
- Committees: saved in one call by a database function. Only the right scope may do it, and only for
  a draft or rejected official. Changes are logged.
- Blank optional dates and numbers are stored as "no value" (not an empty text, not 0).
- Homepage links must be a page on this website (starting with /).

## Tests actually run
- Database: **265 passed, 0 failed** (all earlier suites plus 32 new checks for committees, officials,
  facilities, achievements, population statistics and homepage items). The migration was applied twice,
  rolled back and re-applied with no errors.
- Unit: all test files pass.
- `tsc --noEmit`, `eslint`, `npm run build`: pass.

## Not tested (be honest)
- No browser or signed-in test of these screens.
- Not run against your real Supabase project.

## Rollback
- Database: run `202612160001_officials_committees_cms_rollback.sql`.
- Code: restore the previous copies of the replaced files.

## GitHub
git add src supabase tests README_PHASE_16_2_4_PART2.md
git commit -m "feat(cms): homepage lists, officials with committees, facilities, achievements, population statistics"
git push origin main
