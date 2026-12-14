# Phase 16.2.5: News, Announcements and Services

Install AFTER Phase 16.2.4 part 2.

## Status
Done in this package:
- **Services**: name, summary, description, category, eligibility, procedure steps (one per line, kept in order),
  requirements (one per line, kept in order, saved in one call), fees, processing time, office hours.
  Draft, review, publish, archive and delete with the two-person rule.
- **Category management** for announcements, news and services: add, edit, delete. Categories have no status,
  so they are listed by name and order. Deleting a category leaves its content with no category.
- Announcements and News were already complete from Phase 16.2.3: draft, submit, approve, reject with reason,
  publish, pin and feature (announcements), scheduled publishing (publish date), archive, search and pagination.

Not done yet (say which to build next):
- **Rich text editor** (headings, bold, italics, lists, links, images). This needs a maintained editor library
  and a sanitizer for the output. It is best built together with image upload (Phase 16.2.8).
- **Service PDF forms** (upload and replace). Needs Storage (Phase 16.2.8).
- **Service office-hours and notice settings** (the singleton settings screen).
- Drag-and-drop ordering. Ordering is by number, as elsewhere.
- Images on news and announcements (upload arrives in Phase 16.2.8; paths can be typed for now).

## Install
1. Supabase SQL Editor: run `supabase/migrations/202612170001_services_cms.sql` (safe to run twice).
2. Copy `src` into the project. These files are replaced:
   - `src/lib/cms/registry.ts`, `forms.ts`, `data.ts`, `messages.ts`
   - `src/lib/dashboard-config.ts` (adds Announcement, News and Service Categories to the barangay sidebar)
   - `src/components/cms/cms-form.tsx`, `record-view.tsx`, `cms-module.tsx`
   - `src/app/admin/cms-actions.ts`
   - new: `src/components/cms/catalog-module.tsx`, `src/components/cms/requirements-panel.tsx`
   - tests: `tests/unit/services.test.ts`
3. Run `npm run lint`, `npx tsc --noEmit`, `npm run build`, `npx vitest run`.

## Rules (database)
- Requirements can be changed only while the service is a draft or rejected, by the right scope and, for
  editors, only on their own services. Changes are logged.
- Procedure steps must be a list (the database refuses plain text).
- Category lists are changed only by people who may approve in that scope (as before).

## Tests actually run
- Database: **289 passed, 0 failed** (all earlier suites plus 24 new checks). The migration was applied
  twice, rolled back and re-applied with no errors.
- Unit: all 6 test files pass.
- `tsc --noEmit`, `eslint`, `npm run build`: pass.

## Not tested (be honest)
- No browser or signed-in test of these screens.
- Not run against your real Supabase project.

## Rollback
- Database: `202612170001_services_cms_rollback.sql`.
- Code: restore the previous copies of the replaced files.

## GitHub
git add src supabase tests README_PHASE_16_2_5.md
git commit -m "feat(cms): services with requirements and procedure steps, category management"
git push origin main
