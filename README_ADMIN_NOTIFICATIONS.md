# Add users, Super Admin accounts, notifications, Super Admin self-approval

Install AFTER Phase 16.2.12b and the Account Fixes package.

## What is included
- **Add New User** (Users & Roles, Super Admins only): name, email, role. The person receives an email
  invitation to set their own password. No password is shown or stored in the app. The account is active
  with the chosen role at once.
- **Super Admin accounts**: the Super Admin role is in the role choice for Add New User and for changing a
  role. Only existing Super Admins can create or promote a Super Admin (checked in the database).
- **Role changes** apply immediately and are logged. Changing a role removes module access that no longer applies.
- **Notification bell** (every admin page): unread count badge, a dropdown with title, description, type, date
  and time, and read/unread status. Click an item to open its page (and mark it read). "Mark All as Read" clears
  them all. Notifications are saved in the database, so they remain after refresh or sign-in.
  - Alerts for admins: new registration, account awaiting approval, approved, rejected, suspended, reactivated,
    role changed, Super Admin created, account created, account deleted.
  - Alerts for the account holder: approval, rejection, suspension, reactivation, role change.
  - Content alerts (submitted, approved, returned) come from the approval workflow and show in the same bell.
- **Super Admin self-approval** (your confirmed decision): a Super Admin can approve and publish their own
  content. Regular admins (Barangay Admin, SK Admin, others) still cannot approve their own work; a second person
  must. The database rule is changed for both the publishing step and the two-person check.
- **Activity logs**: creating accounts, Super Admin creation, role changes, approvals, suspensions, deletions,
  and content approvals and publishing (including self-approvals). Each entry has the time and the person.

## Decisions and limits (please read)
- **Live updates are every 30 seconds, not instant.** The bell refreshes on a timer. Instant push would need
  Supabase Realtime turned on for the notifications table; it can be added later.
- **Invitations need email.** Add New User sends an email through Supabase Auth. Check the email settings in
  your Supabase project and the redirect addresses (see setup).
- **The invited account is removed again** if its role cannot be set, so no half-made accounts are left.

## Setup
1. Supabase SQL Editor: run `supabase/migrations/202612250001_admin_notifications_superadmin.sql`.
   It is safe to run twice. It replaces the publishing function and the two-person checks.
2. The server settings from the Account Fixes step must be in place: `SUPABASE_SERVICE_ROLE_KEY` and
   `NEXT_PUBLIC_SITE_URL`, plus the redirect addresses in Supabase Authentication, URL Configuration.
3. Copy `src` into the project. Files:
   - new: `src/app/admin/notification-actions.ts`, `src/components/dashboards/notification-bell.tsx`,
     `src/components/cms/add-account-dialog.tsx`, `tests/unit/admin-notifications.test.ts`
   - replaced: `src/components/dashboards/dashboard-shell.tsx`, `src/styles/dashboard-theme.css`,
     `src/app/admin/user-actions.ts`, `src/components/cms/user-screens.tsx`, `src/lib/cms/messages.ts`
4. Run `npm run lint`, `npx tsc --noEmit`, `npm run build`, `npx vitest run`.

## Tests actually run
- Database: **529 passed, 0 failed**, across all suites. The new suite `130_admin_notifications_tests.sql`
  covers: barangay admins cannot create or promote Super Admins; creating and promoting works for Super Admins;
  registration and approval alerts go to the right people only; mark one / mark all; alerts are private to each
  person; Super Admin self-approval is recorded; barangay admins still blocked from approving their own work; deletion
  alerts. Earlier suites were updated where they encoded the old rule. Two real bugs were found and fixed by the
  tests: a duplicate activity log entry, and a duplicate alert to the account holder.
- Unit: 18 test files pass. Type check, lint and build pass.

## Not tested (be honest)
- The invitation email, the bell in a browser, and creating a real account need your live Supabase project. The
  database rules behind them are tested.
- Please test: Add New User as Super Admin; try the same as a Barangay Admin (it must be refused); create a Super
  Admin; approve and publish your own news item; check the bell count and dropdown.

## Rollback
- Database: `202612250001_admin_notifications_superadmin_rollback.sql` removes the new alert and creation functions.
  The publishing and two-person rules return to the earlier versions by re-running `202612130001_cms_foundation.sql`
  (publishing) and `202612230001_user_management.sql` (accounts); after a rollback, re-run them in that order.

## GitHub
git add src supabase tests README_ADMIN_NOTIFICATIONS.md
git commit -m "feat(admin): add users and Super Admins, role changes, notification bell, Super Admin self-approval"
git push origin main
