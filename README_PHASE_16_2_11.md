# Phase 16.2.11: Content approval workflow

Install AFTER Phase 16.2.10. No database migration: the approval rules, notifications and history were built in 16.2.2.

## What it does
- **Content Approvals** (Barangay Admin, Super Admin) and **SK Content Approvals** (SK Admin): one queue of items
  waiting for review or publication, across announcements, news, events, services, projects, programs, gallery,
  barangay information, officials, facilities, achievements, statistics, documents, SK items and tournaments.
  - Approve or reject (a reason is required) items that are pending review.
  - Publish items that are approved.
  - Your own work is listed as "Waiting for another reviewer". You cannot approve it.
  - Each approver sees only the scope they may review: Barangay items for barangay approvers, SK items for SK approvers.
- **Notifications** for the signed-in user: items submitted to you. "Mark all as read" clears them.
- **Recent approval activity**: the latest submit, approve, reject, publish, return and delete actions, with who did
  them and any reason given.
- Each item's own screen keeps its full history (already in place).

## Rules (database, tested)
- Submitting for review notifies the people who can approve in that scope. The submitter is not notified.
- A person cannot approve or publish their own item, even with the right permission.
- A rejection needs a reason of at least three characters.
- Notifications are private: each person sees and changes only their own.
- Recent approval activity shows everyone's actions to approvers, and only your own actions to anyone else.

## Install
1. No SQL to run.
2. Copy `src` into the project. These files are replaced or added:
   - new: `src/components/cms/approval-queue.tsx`
   - replaced: `src/lib/cms/registry.ts`, `src/lib/cms/messages.ts`, `src/app/admin/cms-actions.ts`,
     `src/components/dashboards/section-page.tsx`, `src/lib/dashboard-config.ts`
   - tests: `tests/unit/approvals.test.ts`
3. Run `npm run lint`, `npx tsc --noEmit`, `npm run build`, `npx vitest run`.

## Tests actually run
- Database: **483 passed, 0 failed** (all earlier suites plus 16 new checks for the queue: who sees what, self-approval,
  SK and barangay separation, notifications, and the activity log). Run with `tests/110_approval_queue_tests.sql`.
- Unit: all 13 test files pass.
- `tsc --noEmit`, `eslint`, `npm run build`: pass.

## Not done yet
- **Notification links** point to the older pages under /admin/cms, which are not in the sidebar. They are shown as text
  here, not as links. Tell me if you want them to open the matching sidebar screen.
- **Bulk approval** (choosing several items at once). Items are approved one at a time, so each decision is recorded.
- **A notification count on the sidebar.** The count is shown on the approvals screen only.
- **Email alerts** for reviewers. Notifications appear in the system only.

## Not tested (be honest)
- No browser or signed-in test of the queue screen.
- Not run against your real Supabase project.

## Rollback
- Code only: restore the previous copies of the replaced files and delete `approval-queue.tsx`.

## GitHub
git add src tests supabase README_PHASE_16_2_11.md
git commit -m "feat(cms): content approval queue, reviewer notifications and approval activity"
git push origin main
