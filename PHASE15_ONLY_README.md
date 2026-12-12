# Barangay Igdanlog: Phase 15 ONLY Dashboard Foundation

This is a Phase 15-only additive patch for your existing Phase 1-14 project. It contains the six role-specific dashboard UI routes, shared dashboard shell, scoped CSS, server-side counts and module-assignment schema. **It does not implement the complete CMS or approval workflow.** Do not treat Phase 15 as finished.

## Merge safely
1. Back up/commit the working project.
2. Extract ZIP separately; copy `src` and `supabase` into your existing project root.
3. REVIEW AND REPLACE these existing Phase 2 placeholder routes ONLY:
   - `src/app/admin/dashboard/page.tsx`
   - `src/app/admin/barangay/page.tsx`
   - `src/app/admin/barangay-official/page.tsx`
   - `src/app/admin/sk/page.tsx`
   - `src/app/admin/sk-official/page.tsx`
   - `src/app/admin/editor/page.tsx`
4. All other files are additions. Keep `package.json`, `.env.local`, `src/app/globals.css`, authentication actions, Supabase clients, route guards, public pages and earlier migrations unchanged.
5. Requires Phase 2 `requireApprovedUser`, `signOut`, Supabase server client, and Phase 3 `PhilippineClock` at `src/components/layout/philippine-clock.tsx`. If your existing clock is at a different path, update the import only.
6. Apply `supabase/migrations/202612100012_dashboard_foundation.sql` once after migration 011. Not idempotent.
7. Run:
```powershell
npm install
npm run lint
npx tsc --noEmit
npm run build
npm run dev
```
8. Test all six dashboards using approved test accounts and verify users cannot access another role's route.

## Visual reference mapping
- Super Admin Dashboard.png -> `/admin/dashboard`
- Barangay Admin Dashboard.png -> `/admin/barangay`
- Barangay Official Dashboard.png -> `/admin/barangay-official`
- SK Admin Dashboard.png -> `/admin/sk`
- SK Official Dashboard.png -> `/admin/sk-official`
- Content Management Dashboard.png -> `/admin/editor`

Shared styling: white sidebar with independent vertical scroll, Barangay Igdanlog branding, location line, top header with Philippine time, role label, statistic cards, content panels, quick actions and recent activity. No admin footer. This is a **responsive structural approximation**, not a pixel-identical recreation. Official seal and avatar remain placeholders. Final browser screenshot comparisons and role-specific refinements are required.

## Security and functional scope
- All routes call the existing Phase 2 server-side guard before loading data.
- Counts come from database queries and show `Unavailable` when denied or missing; no invented statistics.
- Content Editor sidebar uses only database-assigned module keys; assignments cannot be modified by browser clients.
- Quick Actions and management panels are deliberately **nonfunctional placeholders** until server-authorized CRUD, content approval, ownership scopes and audit logs are implemented.
- Phase 15.7 approvals and Phase 15.8 integration testing remain incomplete. Super Admin account approvals are not exposed as a working UI.
- The data layer may return only public RLS-visible counts for many modules. These are not full administrative analytics.
- Role-specific statistics and content scope must be hardened before deployment; do not infer access from visible cards.

## Validation checklist
- [ ] SQL migration applies successfully.
- [ ] Lint, typecheck and build pass.
- [ ] All six dashboards load for their authorized roles only.
- [ ] Pending, suspended and unverified users cannot enter.
- [ ] Super Admin MFA is enforced.
- [ ] Sidebar scrolls independently; no dashboard footer.
- [ ] Content Editor sees only assigned modules.
- [ ] Counts show real RLS-authorized data or Unavailable.
- [ ] No unauthorized CRUD, approval or role assignment is possible.
- [ ] Desktop, tablet and mobile layouts checked.
- [ ] Prior Phases 1-14 still work.
- [ ] Each of six screens compared against approved reference.
- [ ] Complete CMS, approval workflow and audit tests before marking Phase 15 complete.

## GitHub
```powershell
git add .
git commit -m "feat: add Phase 15 dashboard foundation"
git push origin main
```

No complete build, live Supabase integration or visual browser test has been executed against your existing project. Stop after this package until validation and remaining Phase 15 work are complete.
