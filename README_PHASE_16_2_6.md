# Phase 16.2.6: Projects, Programs and Events

Install AFTER Phase 16.2.5.

## Status
Done in this package:
- **Projects**: name, summary, description, location, status (planned, ongoing, completed, on hold, cancelled),
  progress (0 to 100, enforced by the database), start and target dates (the target cannot be before the start),
  verified funding information, image path, feature flag, order. Review, publish, archive, search and pagination.
- **Project updates** (progress log on each project): approvers post, edit and remove updates. Each update
  shows on the public project page, with its progress percentage and date.
- **Programs**: name, summary, description, category, image path, order. Same review workflow as Projects.
- **Program and Event categories**: add, edit, delete (same screens as the other categories).
- **Events**: already complete from Phase 16.2.3 (dates, times, venue, kind: event or tournament, sport,
  age eligibility, registration, status label, category, review and publish).

Decisions to confirm:
- **Project updates are published as soon as they are saved**, and only barangay approvers (Barangay Admin,
  Super Admin) can post or remove them. Officials cannot post updates. The project itself still goes through
  the two-person review. Tell me if updates should go through review too.
- **"Featured" events**: Events have no featured flag. Featured events are shown through the homepage Events
  list (Phase 16.2.4), so no event column was added.
- **Past events**: the public Events page already separates past from upcoming by date. The admin screen
  lists all events and does not yet have a separate archive filter.

Not done yet:
- Admin calendar view (the public page has the calendar).
- Images for projects, programs and events (upload arrives in Phase 16.2.8; paths can be typed).

## Install
1. Supabase SQL Editor: run `supabase/migrations/202612180001_projects_programs_cms.sql` (safe to run twice).
2. Copy `src` into the project. These files are replaced:
   - `src/lib/cms/registry.ts`, `data.ts`, `messages.ts`
   - `src/lib/dashboard-config.ts` (sidebar: Projects, Programs, Program Categories and Event Categories
     replace the combined "Projects & Programs" item for barangay roles)
   - `src/components/cms/cms-module.tsx`
   - `src/app/admin/cms-actions.ts`
   - new: `src/components/cms/project-updates-panel.tsx`
   - tests: `tests/unit/projects.test.ts`, `tests/unit/services.test.ts`
3. Run `npm run lint`, `npx tsc --noEmit`, `npm run build`, `npx vitest run`.

## Tests actually run
- Database: **319 passed, 0 failed** (all earlier suites plus 30 new checks for projects, programs,
  categories and project updates). The migration was applied twice, rolled back and re-applied with no errors.
- Unit: all 7 test files pass.
- `tsc --noEmit`, `eslint`, `npm run build`: pass.

## Not tested (be honest)
- No browser or signed-in test of these screens.
- Not run against your real Supabase project.

## Rollback
- Database: `202612180001_projects_programs_cms_rollback.sql` (the created_by column on project updates is kept).
- Code: restore the previous copies of the replaced files.

## GitHub
git add src supabase tests README_PHASE_16_2_6.md
git commit -m "feat(cms): projects with progress updates, programs, event categories"
git push origin main
