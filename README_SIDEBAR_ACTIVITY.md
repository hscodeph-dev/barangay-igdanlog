# Phase 16.2.16: Sidebar cleanup and Activity Logs (filter, export, clear)

Install AFTER Phase 16.2.15 (header).

## Sidebar
- **User & Roles** is now **User Management** (the app's label was "Users & Roles"; it now reads "User Management").
- **Removed** from the sidebar: Pending Approvals, Active Accounts, Suspended Accounts, Navigation Menu, Website Settings.
  Nothing was deleted from the database or the code paths behind them:
  - Pending, active and suspended accounts: use the status filter on User Management (every status, approve, reject,
    suspend and reactivate are still there).
  - Navigation menu and website settings: use Appearance & Customization (the menu and contact/footer sections).
- **Old addresses still work.** Links such as `/admin/dashboard/pending-approvals` (used in notifications) redirect to the
  new location with the same filter.

## Activity Logs
- **Date filter:** start date and end date (Philippine Time). The end date is included in full. Apply Filter / Clear Filter.
- **Export Logs:** downloads a CSV (`activity-logs-YYYY-MM-DD.csv`) with the records matching the dates shown. Columns: date and time (PHT),
  user, user role, action, description, account affected, IP address. The export is capped at 5,000 records; a larger
  range asks you to narrow the dates.
- **Clear Logs:** opens a dialog that states exactly what will be removed. You must type the confirmation word and tick a box:
  - with dates selected: type `CLEAR`, and only those dates are removed;
  - with no dates selected: type `CLEAR ALL`, and every record is removed (the dialog warns you first).
  Every clear is recorded in a protected audit (who, when, how many, which dates). Nobody can delete that audit.
- **Permissions are enforced in the database:** only the Super Admin, signed in with MFA, can list, export or clear.
  Barangay Admins, officials, visitors and a Super Admin without MFA are refused.
- Pagination: 25 records per page.

## Not included / limits (please read)
- **IP address:** the system does not record IP addresses in the activity log, so the column shows "Not recorded".
  Nothing was invented. Recording IP addresses needs a change where actions are logged (I can add it in a later step).
- **Retention:** the system has no retention rule or protected records, so there was nothing to preserve beyond the audit above.
- **Search on the log:** the log did not have a search before, and none was added here (date filter and pagination only).
- **Scope of the log:** the page now lists all logged actions. Before, it listed only account actions.
- **Clearing is permanent.** There is no undo. The audit record keeps the count and dates, not the removed records.

## Install
1. Supabase SQL Editor: run `supabase/migrations/202612280001_activity_logs_admin.sql` (safe to run twice).
2. Copy `src` into the project:
   - new: `src/components/cms/activity-logs-panel.tsx`, `src/components/cms/clear-logs-dialog.tsx`,
     `src/app/admin/activity/export/route.ts`, `src/app/admin/activity-actions.ts`, `src/lib/activity/csv.ts`,
     `src/lib/activity/range.ts`, `src/lib/activity/describe.ts`, `tests/unit/activity.test.ts`
   - replaced: `src/components/dashboards/section-page.tsx`, `src/lib/dashboard-config.ts`, `src/lib/cms/registry.ts`,
     `src/lib/cms/messages.ts`, `src/styles/dashboard-theme.css`, `tests/unit/sidebar-links.test.ts`, `tests/unit/users.test.ts`
3. Run `npm run lint`, `npx tsc --noEmit`, `npm run build`, `npx vitest run`.

## Tests actually run
- Database: **604 passed, 0 failed** across all suites (full rebuild). The new suite `170_activity_logs_tests.sql` (run last,
  because it finally clears the log) covers: filtering with the end date included; single-day filters; paging; export
  following the filter; refused access for Barangay Admins, visitors and a Super Admin without MFA; the typed
  confirmation; a range clear removing only the chosen dates; the protected audit; direct deletes still blocked.
  Two real problems were found and fixed by the tests (fixture dates clashed with records made during the run; the
  audit policy could not run for the signed-in user).
- Unit: 25 test files pass (CSV escaping, formula neutralising, date ranges, descriptions, sidebar changes).
- Type check, lint and build pass; the build includes `/admin/activity/export`.

## Not tested in a browser (please check)
- The filter, export download, Clear Logs dialog and sidebar were not clicked in a browser. Please check: filter a date
  range; export and open the CSV in Excel; open Clear Logs and confirm the button stays disabled until the word and the
  box are right; check the sidebar; open an old link such as `/admin/dashboard/pending-approvals`.
