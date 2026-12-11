# Barangay Igdanlog: Phase 4 ONLY additive patch

This ZIP contains **only Phase 4 additions**, not the cumulative Phase 1-3 project. It is designed to merge into your existing project after Phase 3. It includes a complete replacement homepage route, a new homepage component, a new scoped CSS file, a Supabase public-content reader and a SQL migration.

## Merge safely
1. Back up your working Phase 1-3 project or commit it to Git.
2. Extract this ZIP into a temporary directory.
3. Copy the `src` and `supabase` directories into the root of your existing project, preserving paths.
4. **Review before replacing** `src/app/(public)/page.tsx`, because Phase 1 already has this file. This is the ONLY expected collision with the original Phase 1-3 project. If you customized the homepage, merge it manually.
5. Do NOT replace `.env.local`, `package.json`, `src/app/layout.tsx`, `src/app/(public)/layout.tsx`, `src/app/globals.css`, authentication files, public header/footer, or other pages. They are NOT in this patch.
6. Existing `@supabase/supabase-js` from Phase 2 is required. If missing, run `npm install @supabase/supabase-js`.
7. In Supabase SQL Editor, run `supabase/migrations/202612100002_homepage.sql` **once after Phase 2 migration**. It is not idempotent.
8. Keep your existing Supabase `.env.local` values and run:
```powershell
npm install
npm run lint
npx tsc --noEmit
npm run build
npm run dev
```
9. Open http://localhost:3000 and check 320px, 375px, 768px and desktop widths. Test links, published content, draft visibility, responsive layout and existing admin routes.

## Visual reference
The approved `Home Page.png` screenshot has a two-level header, wide barangay hall photograph, dark navy and green welcome heading, two CTA buttons, seven quick-access tiles, a three-column news/announcements/events row, project progress cards, quick facts, photo highlights and dark green footer. The Phase 3 header/footer are reused without changes. Phase 4 recreates the section hierarchy and approximate styling with real React and scoped CSS.

**Not yet pixel-identical:** The screenshot's barangay hall photo, official seal and gallery images are not available as approved standalone assets. Do not use the entire screenshot as a page background. The hero currently uses a gradient until an authorized standalone photo is provided and its path is set in the published `homepage_sections` hero record. No sample statistics, announcements or contact numbers are fabricated. Real Supabase data must be published for the cards to populate. Search and CMS editing remain later phases.

## Security
Homepage data is read with the publishable key only. RLS exposes published records and blocks browser writes. Do not add service-role credentials to `NEXT_PUBLIC_` variables. The future admin CMS must enforce role checks and review workflow before writing.

## Expected result
Homepage renders all planned sections with appropriate empty states until content is published. Existing public layout and Phase 2 security remain unchanged.

## Completion checklist
- [ ] `npm run lint` passes
- [ ] `npx tsc --noEmit` passes
- [ ] `npm run build` passes
- [ ] Homepage loads without errors
- [ ] SQL migration applied successfully
- [ ] Published-only RLS verified against Supabase
- [ ] Responsive layout checked at 320px, 375px, 768px and desktop
- [ ] Header/footer and admin routes from earlier phases remain intact
- [ ] Final visual comparison after authorized photo and seal assets are provided

## GitHub
```powershell
git add .
git commit -m "feat: add Phase 4 homepage only"
git push origin main
```

This reconstructed patch has not been build-tested or visually verified in a browser. Stop after Phase 4 until tests pass.
