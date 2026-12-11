# Barangay Igdanlog: Phase 7 ONLY patch

This ZIP contains **only Phase 7 Services module additions**, designed to merge with your existing Phase 1-6 project.

## Files
- REVIEW AND REPLACE: `src/app/(public)/services/page.tsx` (the old placeholder route).
- ADD: `src/app/(public)/services/[slug]/page.tsx`.
- ADD: `src/components/public/services-content.tsx`.
- ADD: `src/lib/services.ts`.
- ADD: `src/styles/services.css`.
- ADD: `supabase/migrations/202612100005_services.sql`.

No earlier-phase files, `package.json`, `.env.local`, global CSS, shared header/footer, login, or homepage are included.

## Safe merge
1. Commit or back up your current Phase 1-6 project.
2. Extract ZIP separately. Copy `src` and `supabase` into your existing project root.
3. Review `src/app/(public)/services/page.tsx` before replacing it. This is the only expected existing-file collision.
4. Do not overwrite existing credentials, global CSS, layouts or other modules.
5. Requires Phase 3 `src/components/public/page-banner.tsx` and Phase 2 `@supabase/supabase-js`.
6. Apply `supabase/migrations/202612100005_services.sql` in Supabase SQL Editor **once**, after migrations 001-004. It is not idempotent.
7. Keep `.env.local` unchanged.
8. Run:
```powershell
npm install
npm run lint
npx tsc --noEmit
npm run build
npm run dev
```
9. Open `http://localhost:3000/services`. Test category filters, search, detail routes, forms, reminders and responsive layout. Check earlier pages and Phase 2 admin security again.

## Approved Services.png design comparison
The reference has the shared dark green Philippine clock/social header, white navigation, large barangay hall photographic hero with breadcrumb, navy/green title and green subtitle, mint service notice and office-hours card, four-column icon service grid, right-hand assistance and blue reminders cards, PDF forms grid, horizontal five-step procedure and dark green footer.

This patch reproduces the **section order, approximate proportions, green/navy colors, icon cards, search and category controls, sidebar, forms and procedure layout** in React and scoped CSS. Phase 3 shared header/footer/banner are preserved. It does not use the screenshot as a page background. The screenshot's hall photo, seal, contact numbers, example service fees and sample PDF forms are not verified standalone assets or data, so they are not copied into the site.

**Pixel-identical fidelity is not yet verified.** The hero uses the Phase 3 banner until an approved standalone hall image is supplied and integrated. Empty states are intentional until real verified records are published.

## Supabase and security
Five new tables: service_categories, services, service_requirements, service_forms and service_settings. RLS exposes only published services, settings and forms, and requirements belonging to published services. Browser users have SELECT only. Future CMS authorization and approval workflows are scheduled for Phase 15. Only trusted database operators should publish verified content until then.

This is informational only: no resident accounts, online document application processing or collection of resident identity documents.

## Testing checklist
- [ ] SQL migration runs successfully after 001-004.
- [ ] `npm run lint`, `npx tsc --noEmit`, `npm run build` pass.
- [ ] Public services list loads; search and category filters work.
- [ ] Detail page shows published requirements, eligibility, fees, procedures and processing times.
- [ ] PDF links resolve only to verified existing files under `/public/documents/`.
- [ ] Anonymous users cannot read draft records.
- [ ] Mobile 320px/375px, tablet 768px and desktop layouts checked.
- [ ] Earlier phases and admin route protection remain functional.
- [ ] Visual comparison completed against Services.png with approved image assets.

## GitHub
```powershell
git add .
git commit -m "feat: add Phase 7 Barangay Services only"
git push origin main
```

Build, live Supabase integration and visual browser tests have not been completed in this environment. Stop after Phase 7 until validation passes.
