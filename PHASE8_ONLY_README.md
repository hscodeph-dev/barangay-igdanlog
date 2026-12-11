# Barangay Igdanlog: Phase 8 ONLY patch

This ZIP contains **only Phase 8 Projects & Programs additions**, for your existing Phase 1-7 project. It does not include any earlier phase's source, configuration, credentials or reference screenshots.

## Files
- REVIEW AND REPLACE: `src/app/(public)/projects/page.tsx` (the original placeholder route).
- ADD: `src/app/(public)/projects/[slug]/page.tsx`.
- ADD: `src/app/(public)/projects/programs/[slug]/page.tsx`.
- ADD: `src/components/public/projects-content.tsx`.
- ADD: `src/lib/projects.ts`.
- ADD: `src/styles/projects.css`.
- ADD: `supabase/migrations/202612100006_projects_programs.sql`.

## Safe installation
1. Back up or commit your existing Phase 1-7 project.
2. Extract ZIP into a separate folder.
3. Copy `src` and `supabase` directories into your existing project root, preserving structure.
4. Review `src/app/(public)/projects/page.tsx` before replacing it. This is the only expected existing-file collision.
5. Keep `.env.local`, `package.json`, global CSS, homepage, shared layout, auth and all prior SQL migrations unchanged.
6. Requires Phase 3 `src/components/public/page-banner.tsx` and Phase 2 `@supabase/supabase-js`.
7. In Supabase SQL Editor, run `202612100006_projects_programs.sql` **once after migrations 001-005**. This migration is not idempotent.
8. Run in Windows PowerShell:
```powershell
npm install
npm run lint
npx tsc --noEmit
npm run build
npm run dev
```
9. Open `http://localhost:3000/projects` and test search, status/category filters, project and program details, featured project, progress bars and responsive layout. Recheck earlier phases and admin route protection.

## Design reference: Projects.png
The supplied screenshot shows the shared dark green time/social header and white navigation, a wide barangay hall photographic banner with breadcrumb and navy heading, green project tab, white programs tab, three-column project cards with images, status badges, locations, dates, descriptions, progress bars and outlined detail buttons, right sidebar with status counts and featured project, a five-column pastel community-program grid, mint call-to-action strip and dark green footer.

This patch implements the corresponding structure and approximate spacing/colors with real React and scoped CSS. Phase 3 shared header/footer/banner remain untouched. It does **not** use the screenshot as a page background. The hall photograph, seal, example road project photos and sample statistics are not verified standalone assets or official data and therefore are not copied into the app. Only published Supabase records appear.

**Pixel-perfect fidelity has not been verified**. Use owner-approved standalone images and perform desktop/mobile browser comparisons against Projects.png before final design sign-off.

## Security and data
Four tables: `projects`, `project_updates`, `programs`, `program_categories`. RLS permits public SELECT only for published projects/programs and updates belonging to published projects. Browser roles cannot write. The CMS editing/approval workflow is deferred to Phase 15. Only trusted database operators should publish verified content until then.

## Acceptance checks
- [ ] SQL migration applied successfully after prior migrations.
- [ ] Lint, TypeScript and build pass.
- [ ] Public search, filters, detail routes and featured project work.
- [ ] Progress values remain between 0 and 100.
- [ ] Draft/archived projects and updates are not publicly accessible.
- [ ] No unverified funding amounts, photos, or statistics are shown.
- [ ] Layout works at 320px, 375px, 768px and desktop widths.
- [ ] Phases 1-7 remain functional.
- [ ] Visual comparison with approved Projects.png completed.

## GitHub
```powershell
git add .
git commit -m "feat: add Phase 8 Projects and Programs only"
git push origin main
```

Build, Supabase and browser tests have not yet been executed in the original project. Stop after Phase 8 until verification passes.
