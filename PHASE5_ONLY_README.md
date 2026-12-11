# Barangay Igdanlog: Phase 5 ONLY patch

This is an additive patch for an existing Phase 1-4 project. It contains Phase 5 source files, a new SQL migration and this README. No earlier-phase code, credentials, layouts or assets are included.

## Merge safely
1. Back up your working project or commit it to Git.
2. Extract ZIP separately and copy its `src` and `supabase` folders into your project root.
3. **Review and replace only** `src/app/(public)/about/page.tsx` (the existing Phase 1 About placeholder). If you customized it, merge manually.
4. All other files are additions relative to Phase 1-4. If you already installed Phase 5 or later, compare before copying.
5. Do not overwrite `.env.local`, `package.json`, `src/app/globals.css`, `src/app/(public)/layout.tsx`, homepage, authentication, or existing SQL migrations. They are not included.
6. Requires `@supabase/supabase-js` from Phase 2 and `PageBanner` from the Phase 3-only patch at `src/components/public/page-banner.tsx`.
7. In Supabase SQL Editor, run `supabase/migrations/202612100003_about.sql` **once after Phase 2 and Phase 4 migrations**. It is not idempotent.
8. Keep your existing `.env.local` Supabase values.

## VS Code / PowerShell
```powershell
npm install
npm run lint
npx tsc --noEmit
npm run build
npm run dev
```
Open `http://localhost:3000/about` and `http://localhost:3000/about/officials`.

## Reference design
The approved `About.png` includes the shared two-level header, wide barangay hall banner, section tabs, two-column overview, mission/vision/core values cards, location and population panels, history, facilities and achievements. This patch implements the section hierarchy and responsive cards using real HTML/React/CSS, reusing the Phase 3 shared header/footer/banner. It does not use the screenshot as a page background.

**Exact visual matching is not verified.** The hall photograph, seal, map, historical photos and population values from the screenshot are not independently verified official assets or data. The About page shows honest placeholders until verified content is published in Supabase. A pixel-level comparison and browser test are still required.

## Database and security
Seven About tables, published-only RLS reads and no browser write grants. No real officials, contacts, statistics, history or achievements are seeded. Future Phase 15 CMS will implement authorized editing and approval workflows. For now, only trusted SQL Editor operators can publish verified records.

## Test checklist
- [ ] Build, lint, typecheck pass.
- [ ] `/about` and `/about/officials` render.
- [ ] Tab anchors navigate correctly.
- [ ] No fake officials or statistics appear.
- [ ] Draft and pending records are not publicly accessible.
- [ ] Published records display, committee joins show only published relationships.
- [ ] 320px, 375px, 768px and desktop layouts have no horizontal overflow.
- [ ] Existing Phase 1-4 pages and Phase 2 security still work.
- [ ] Compare visually with approved About.png once independent assets are available.

## GitHub
```powershell
git add .
git commit -m "feat: add Phase 5 About and Officials only"
git push origin main
```

This reconstructed patch has not been build-tested or visually verified in a browser. Stop after Phase 5 until validation is complete.
