# Barangay Igdanlog: Phase 2 ONLY additive patch

This is a standalone Phase 2 patch, NOT a cumulative project. It contains only new Phase 2 files plus the Phase 1 login route replacement. It does not include Phase 1's homepage, shared layout, navigation, CSS, assets or package.json.

## Safe application to your existing Phase 1 folder
1. Back up the working Phase 1 project or commit it to Git.
2. Extract this ZIP to a temporary folder.
3. Copy `src`, `supabase` into the root of your existing Phase 1 project, preserving their directory structure.
4. **Existing file collision:** `src/app/admin/login/page.tsx` exists in Phase 1. Review and replace ONLY that placeholder route. If you've customized it, merge manually. Other included files are new relative to the original Phase 1 package.
5. Do not overwrite your existing `package.json`, `.env.local`, `src/app/layout.tsx`, `src/app/globals.css`, or public website files. None are included in this patch.
6. Install dependencies in the existing Phase 1 project:
```powershell
npm install @supabase/supabase-js @supabase/ssr
```
7. Ensure Next.js 16 supports `src/proxy.ts`; if your Phase 1 version is older, upgrade Next.js and matching eslint-config-next after reviewing compatibility.
8. Add the following lines to your existing `.env.local` (create it from `.env.example` if needed):
```dotenv
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=YOUR_PUBLISHABLE_KEY
```
Never commit secrets. No service role key belongs in `NEXT_PUBLIC_`.
9. In Supabase SQL Editor, run `supabase/migrations/202612100001_security_foundation.sql` **once on a fresh project**. It is not idempotent.
10. Configure Supabase Auth email confirmation, site URL `http://localhost:3000`, email confirmation redirect `/auth/confirm` and TOTP MFA.
11. Create and verify the intended Super Admin Auth user. Replace the placeholder UUID in `supabase/bootstrap_super_admin.sql`, review and execute it as database owner. Never expose SQL Editor credentials.
12. Run:
```powershell
npm run lint
npx tsc --noEmit
npm run build
npm run dev
```
13. Check `/admin/login`, `/admin/signup`, `/admin/pending`, `/admin/mfa`, and six protected dashboards. Verify unverified and pending accounts cannot access them; verify Super Admin requires AAL2. Test anonymous RLS and role escalation denial against your own Supabase project.

## Phase 2 security scope
Includes profile/role/permission tables, pending-by-default signup, RLS, server session helpers, protected role routes, account approval SQL function and manual Super Admin bootstrap. Dashboard designs and account approval UI are deferred to Phase 15. The authentication UI is provisional until Phase 14. Production readiness and tests are NOT claimed.

## Caution
This patch was reconstructed from the earlier Phase 2 implementation because the prior cumulative project files were not available in the current workspace. It is intended for the original Phase 1 scaffold; compare existing files before copying. No live build or Supabase test has been completed for this patch.
