# Barangay Igdanlog: Phase 14 ONLY Authentication UI Patch

This is an additive/replacement UI patch for your existing Phase 1-13 project. It does not include Phase 2 authentication backend code, credentials, SQL migrations, dashboards or previous public pages.

## Files
- REVIEW AND REPLACE: `src/app/admin/login/page.tsx`.
- REVIEW AND REPLACE: `src/app/admin/signup/page.tsx`.
- ADD: `src/app/admin/forgot-password/page.tsx`.
- ADD: `src/app/admin/reset-password/page.tsx`.
- ADD: `src/app/admin/auth-error/page.tsx`.
- ADD: `src/components/auth/auth-shell.tsx`.
- ADD: `src/components/auth/auth-form.tsx`.
- ADD: `src/styles/auth.css`.

## Safe merge
1. Back up your existing Phase 1-13 project or commit it to Git.
2. Extract ZIP separately and copy the `src` folder into your project root.
3. Review the two existing login/signup pages before replacing. If you customized them, merge manually. All other files are additions relative to the earlier patches.
4. Keep `package.json`, `.env.local`, `src/app/globals.css`, `src/app/admin/actions.ts`, `src/lib/supabase/*`, `src/lib/auth/*`, `src/proxy.ts`, all existing admin guards, public layout, homepage and SQL migrations unchanged.
5. Requires Phase 2 server actions `signIn`, `signUp`, `postLoginDestination` and Supabase browser client. No new dependencies or SQL migration required.
6. Run:
```powershell
npm install
npm run lint
npx tsc --noEmit
npm run build
npm run dev
```
7. Test `/admin/login`, `/admin/signup`, `/admin/forgot-password`, `/admin/reset-password`, `/admin/pending`, `/admin/mfa`, and all six protected dashboards. Verify approved users reach only their authorized routes.

## Design fidelity
The approved `Sign in and Sign up.png` shows a split-panel administration layout with dark green branded area, Barangay Igdanlog seal/name, a white form area, navy headings, pale outlined fields, green buttons, password visibility control, and login/register links. This patch recreates that visual hierarchy in responsive React/CSS. No screenshot is used as a background. The seal is a placeholder until an approved standalone logo is provided.

**Pixel-perfect fidelity has not been verified.** Run browser comparison at desktop, tablet and mobile sizes before signing off.

## Important integration notes
- Requested signup roles are advisory only. Phase 2 must continue to create pending profiles with no self-assigned Super Admin role.
- Phase 2 server-side checks, MFA and RLS must remain active. Hidden links do not constitute authorization.
- Contact number is included in the Phase 14 form but the original Phase 2 signup action does not persist it. Add a reviewed private contact-number column and trusted validation in a future migration before claiming persistence.
- Forgot Password uses Supabase password reset email. Configure the allowed redirect URL `http://localhost:3000/admin/reset-password` and production equivalent. Ensure the recovery token is properly exchanged into a recovery session before permitting password updates; the supplied reset page is a UI foundation and must not be treated as a fully validated recovery flow.
- Email confirmation redirect and account approvals still depend on Phase 2 configuration. Approval management UI is scheduled for Phase 15.

## Testing checklist
- [ ] Build/lint/typecheck pass.
- [ ] Login form signs in approved users only.
- [ ] Pending/rejected/suspended accounts remain blocked.
- [ ] Super Admin MFA is required.
- [ ] Signup cannot grant itself Super Admin.
- [ ] Email verification works.
- [ ] Password reset email and recovery session are verified end-to-end.
- [ ] Login/signup match approved reference closely on desktop/mobile.
- [ ] Earlier Phase 1-13 routes remain functional.

## GitHub
```powershell
git add .
git commit -m "feat: add Phase 14 authentication UI only"
git push origin main
```

No complete build, live Supabase authentication or browser visual tests have been performed. Stop after Phase 14 until validation passes.
