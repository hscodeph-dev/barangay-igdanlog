# Barangay Igdanlog: Phase 16 ONLY Website Customization Foundation

This is an additive patch for your existing Phase 1-15 project. It contains only Phase 16 files. No previous project files are included or overwritten.

## Included
- Super Admin-protected `/admin/customization` page.
- Website branding, tagline and primary/secondary color preview.
- Local live preview with header, hero, cards and footer.
- Read-only view of configured logo, favicon, banner, contact and footer settings.
- Supabase schema for website settings, appearance, navigation, social links, homepage section visibility and audit records.
- Published-only RLS reads; no browser-side writes.

## Important scope limits
**This is a preview and database foundation, not the complete Phase 16 management system.** Changes in the form are local only, not saved or published. Secure server-side settings updates, image uploads, navigation editor, social link editor, homepage section editor, audit recording and preview-to-publish workflow are still required. Do not treat Phase 16 as finished or production ready.

## Safe installation
1. Back up or commit your Phase 1-15 project.
2. Extract ZIP separately and copy the `src` and `supabase` directories into the existing project root.
3. All files are new relative to the earlier patches, assuming you have not already created `/admin/customization` or identically named customization files. Review collisions before copying.
4. Keep `package.json`, `.env.local`, `src/app/globals.css`, shared layouts, Phase 2 authentication, dashboard routes and all earlier SQL migrations unchanged.
5. Requires Phase 2 `requireApprovedUser` and Supabase JS client.
6. Apply `supabase/migrations/202612120001_customization.sql` once in Supabase SQL Editor after the Phase 15 migration. It is not idempotent.
7. Run:
```powershell
npm install
npm run lint
npx tsc --noEmit
npm run build
npm run dev
```
8. Sign in with a verified, active Super Admin with MFA and open `http://localhost:3000/admin/customization`. Test that other roles cannot open this route.

## UI reference
Phase 16 uses the approved Super Admin dashboard's green/white/navy design language. The customization page is a separate Super Admin tool and does not replace any of the six dashboard designs. It uses real React/CSS controls and a live preview, not screenshot backgrounds.

**Exact visual matching is not verified.** There is no separately approved Appearance/Customization screenshot in the supplied references. A dedicated reference is needed for pixel-level design approval. Existing approved dashboard layouts must not be redesigned.

## Security notes
- Server-side Super Admin guard is required on the route.
- RLS denies direct browser writes to configuration tables.
- Public reads expose published settings and enabled navigation/social links only.
- The migration does not seed unverified official contact details or logos.
- Before production, implement a trusted server-side publish operation, validation of image paths and external URLs, audit logs, CSRF/rate limiting and a rollback mechanism.

## Tests
- [ ] SQL migration succeeds after earlier migrations.
- [ ] Lint, typecheck and build pass.
- [ ] Super Admin MFA and authorization enforced.
- [ ] Other roles denied access to `/admin/customization`.
- [ ] Local color/name/tagline preview works; Reset Preview works.
- [ ] No client-side writes are possible.
- [ ] No unverified contact/logo details appear.
- [ ] Desktop, tablet and mobile layouts checked.
- [ ] Earlier Phase 1-15 pages and security remain functional.
- [ ] Final customization UI reference and browser comparison completed.

## GitHub
```powershell
git add .
git commit -m "feat: add Phase 16 website customization foundation"
git push origin main
```

Build, live migration and browser visual tests have not yet been executed in your existing project. Stop after Phase 16 until validation and remaining features are completed.
