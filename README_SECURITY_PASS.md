# Phase 16.2.14: Security and regression pass

Install AFTER Phase 16.2.12 (colours). No new migration.

## Findings and fixes
1. **Legacy admin CMS used the service-role key (fixed, critical).** The old `/admin/cms` pages and server
   actions (Phase 16.1) used the service-role key, which bypasses row-level security, and the page had no access
   check of its own. Those screens were replaced by the module screens in Phases 16.2.1 to 16.2.9. They are now
   removed. Nothing else used them.
2. **Health check revealed the phase number and service name (fixed, low).** It now returns only `{ "status": "ok" }`.
3. **Checked and found sound:**
   - the service-role key is used only in server-only files and never in browser components;
   - no `dangerouslySetInnerHTML` except the validated colour style;
   - every admin page is guarded (the shared section page checks the signed-in user and role);
   - return addresses are checked against the allowed admin paths before redirecting.

## New security regression checks (`supabase/tests/150_security_regression_tests.sql`)
- visitors cannot run any save or admin function (16 functions checked, and the list is confirmed complete);
- visitors cannot read inquiries, the activity log, notifications, profiles, role assignments or login accounts;
- a Barangay Official cannot publish content, change the website name or colours, or rename other accounts by writing
  to the tables directly;
- a Barangay Admin cannot assign roles directly, or delete the activity log;
- a Barangay Official cannot read the activity log or insert notifications for others;
- even the Super Admin cannot erase the activity log;
- a pending (never approved) account cannot write content;
- visitors see only published content and cannot read tournament players.

## Install
1. Remove the legacy CMS (these files should no longer exist in your project):
   - delete the folder `src/app/admin/cms/`
   - delete `src/components/admin/cms-editor.tsx`
   - delete `src/lib/cms/admin-client.ts`, `src/lib/cms/permissions.ts`, `src/lib/cms/modules.ts`
   Then delete the `.next` folder (stale build cache).
2. Copy `src/app/api/health/route.ts` and `tests/unit/security.test.ts`.
3. Run the SQL check in the Supabase SQL Editor is not needed; it runs in the test database. Optionally run
   `150_security_regression_tests.sql` against your test database.
4. Run `npm run lint`, `npx tsc --noEmit`, `npm run build`, `npx vitest run`.

## Tests actually run
- Database: **578 passed, 0 failed**, across all suites (the new file adds 22 checks). Full rebuild from clean.
- Unit: 21 test files pass. Type check, lint and build pass.

## Not tested / still to do
- Not checked against your live Supabase project or in a browser.
- Not covered in this pass: uploaded-file content checks against real files; rate limiting and bot protection on the
  public contact form (needs a hosting setting); the Supabase dashboard settings (MFA enforcement for the Super Admin
  account, email confirmation, password rules). Those go in the production readiness step (16.2.15).

## GitHub
git add -A src supabase tests README_SECURITY_PASS.md
git commit -m "security: remove legacy service-key CMS, minimal health check, security regression tests"
git push origin main
