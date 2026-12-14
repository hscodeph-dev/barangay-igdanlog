# Published Content: publish all draft content in one step

Install AFTER Phase 16.2.16.

## What it does
- **Published Content** is a new sidebar item (Super Admin and Barangay Admin).
- It lists everything saved as a draft across all modules: announcements, news, events, services, projects,
  programs, gallery, barangay information, officials, facilities, achievements, statistics, documents, SK items and
  tournaments. You can switch the filter to waiting for review, approved, returned, or all unpublished.
- Tick items (or **Select all**) and press **Publish selected**. A confirmation appears first.
- Each item goes through the normal steps (submit, approve, publish). The result says how many were published and,
  if any were not, why. Items that could not be published stay as they were.

## The rules still apply
- A Super Admin can publish everything, including their own work.
- A Barangay Admin cannot publish their own draft. Another reviewer must approve it, so it fails in the batch and stays a draft.
- A Barangay Official can submit but cannot approve, so their items stop at review.
- Rejected and archived items are not published; return them to draft first.
- A batch can hold up to 200 items. One failure does not stop the others.

## Install
1. Supabase SQL Editor: run `supabase/migrations/202612290001_publish_content_batch.sql` (safe to run twice).
2. Copy `src` into the project:
   - new: `src/app/admin/published-actions.ts`, `src/components/cms/published-content-panel.tsx`,
     `src/components/cms/publish-batch-form.tsx`, `tests/unit/published-content.test.ts`
   - replaced: `src/lib/cms/registry.ts`, `src/lib/dashboard-config.ts`, `src/components/dashboards/section-page.tsx`,
     `src/styles/dashboard-theme.css`
3. Run `npm run lint`, `npx tsc --noEmit`, `npm run build`, `npx vitest run`, then redeploy.

## Tests actually run
- Database: **615 passed, 0 failed** across all suites. The new suite `180_publish_batch_tests.sql` covers: a Super Admin
  publishing a batch (own and another person's items), a Barangay Admin blocked from their own draft, a Barangay Official
  blocked at approval, a mixed batch where one failure does not stop the rest, a missing item reported, a non-content
  table refused, an empty batch refused, and visitors refused.
- Unit: 28 test files pass. Type check, lint and build pass.

## Not tested in a browser (please check)
- Open Published Content, tick a few drafts, press Publish selected, and confirm they appear on the public site.

## Limits
- Items are published one by one inside the batch (each keeps the normal checks and its own history). It is not a bulk
  database update, so very large batches take a few seconds.
- The list shows the latest 300 unpublished items across all modules.
