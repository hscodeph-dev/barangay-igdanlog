# Phase 16.2.10: Super Admin user management

Install AFTER Phase 16.2.9.

## What it does (Super Admin only, with two-step verification)
- **Users & Roles**: list all accounts with search (name or email), and filters for status and role.
  Open an account to:
  - approve (with a role), reject, suspend, or reactivate it;
  - change its role (the Super Admin role is not given here);
  - for Content Editors, choose which dashboard modules they may use;
  - change the full name;
  - sign the account out everywhere;
  - send a password reset email (the link goes to the account holder; no password is ever shown);
  - delete the login account (after a confirmation).
- **Invite a person**: sends an invitation by email. The account waits as pending until approved.
- **Pending Approvals, Active Accounts, Suspended Accounts**: the same screen, filtered.
- **Activity Logs**: the 50 most recent account actions (approvals, role and module changes, sign-outs, deletions),
  with who did it and to which account.

## Rules (database and server)
- Every change is checked again in the database: the caller must be an active Super Admin who completed MFA.
- Nobody can change their own status, role, sessions or account. Use another Super Admin for that.
- The last active Super Admin cannot be suspended, rejected, demoted or deleted.
- Suspending an account ends all its sessions at once.
- Changing a role removes module access that no longer applies.
- Account changes are logged with the account id and the change (not personal details).
- Only the invitation and the deletion use the service-role key, and only after the database check passes.

## Setup you must do (not in the code)
1. Supabase SQL Editor: run `supabase/migrations/202612230001_user_management.sql`.
2. Environment variables, on your computer (`.env.local`) and on Vercel (Project Settings, Environment Variables):
   - `SUPABASE_SERVICE_ROLE_KEY`: the service-role key from Supabase (Project Settings, API).
     Keep it SECRET. Do not name it with `NEXT_PUBLIC_`, and do not share it in chat, screenshots or GitHub.
   - `NEXT_PUBLIC_SITE_URL`: your site address, for example `https://your-site.vercel.app` (no trailing slash).
     Used for the invitation and reset links.
3. Supabase Authentication, URL Configuration: add `<your site>/admin/reset-password` and `<your site>/admin/login`
   to the allowed redirect URLs. Without this, the email links are refused.
4. Copy `src` into the project. These files are replaced or added:
   - new: `src/lib/auth/admin-api.ts`, `src/lib/auth/account-rules.ts`, `src/app/admin/user-actions.ts`,
     `src/components/cms/user-screens.tsx`
   - replaced: `src/lib/cms/registry.ts`, `src/lib/cms/messages.ts`, `src/components/dashboards/section-page.tsx`
   - tests: `tests/unit/users.test.ts`
5. Run `npm run lint`, `npx tsc --noEmit`, `npm run build`, `npx vitest run`.

## Tests actually run
- Database: **467 passed, 0 failed** (all earlier suites plus 35 new checks). They cover who may call each function,
  approvals and roles, module access for Content Editors, suspension ending sessions and blocking work,
  reactivation, the last-Super-Admin guard, profile names, deletion checks and the logs.
  The migration was applied twice, rolled back and re-applied with no errors.
- Unit: all 13 test files pass.
- `tsc --noEmit`, `eslint`, `npm run build`: pass. The build found one real problem (constants exported from a
  server-action file); it is fixed.

## Not included (be honest)
- **Changing an account's email address.** It needs a verified email flow; not built in this phase.
- **Usernames.** The system has no username field; accounts use the email address.
- **Contact numbers on accounts.** The profile table does not store them.
- **Delete and invite are not tested against a real Supabase project.** They use the service-role key and the
  Supabase admin API, which only a live project can exercise. The database checks around them are tested.
- **Super Admin role grants** stay with the bootstrap script, by design.

## Not tested (be honest)
- No browser or signed-in test of these screens. The MFA step, invitation email and reset email need your project.

## Rollback
- Database: `202612230001_user_management_rollback.sql` (the logs and the stored sessions are not affected).
- Code: restore the previous copies of the replaced files; delete the new files.

## GitHub
git add src supabase tests README_PHASE_16_2_10.md
git commit -m "feat(cms): Super Admin user management (approvals, roles, suspension, invitations, resets, deletion, logs)"
git push origin main
