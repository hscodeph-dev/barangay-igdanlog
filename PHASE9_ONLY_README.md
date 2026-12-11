# Barangay Igdanlog Phase 9 ONLY: SK Corner

This is a Phase 9-only additive patch for your existing Phases 1-8 project. No previous phase code, global CSS, credentials or media files are included.

## Merge safely
1. Back up your existing project or commit it to Git.
2. Extract ZIP separately and copy the `src` and `supabase` directories into your existing project root.
3. **Review before replacing** `src/app/(public)/sk/page.tsx` (the old placeholder). This is the only expected file collision.
4. All other files are additions. Keep `package.json`, `.env.local`, `src/app/globals.css`, shared public layout, authentication and all other routes unchanged.
5. Requires Phase 3 `src/components/public/page-banner.tsx` and Phase 2 `@supabase/supabase-js`.
6. Apply `supabase/migrations/202612100007_sk_corner.sql` once in Supabase SQL Editor, after migrations 001-006. Not idempotent.
7. Run:
```powershell
npm install
npm run lint
npx tsc --noEmit
npm run build
npm run dev
```
8. Open `http://localhost:3000/sk`, test responsive layouts, content links and previous routes.

## Reference design
`SK Corner.png` shows a two-level green/white public header, wide photographic barangay hall and youth hero, green/navy SK Corner title, a seven-segment navigation strip, About SK with quote, SK officials with portraits, SK announcements, featured SK projects, upcoming events, tournaments, program tiles, photo highlights, mint Get Involved banner and dark green footer. The patch reproduces the structural hierarchy, color scheme, card layout and responsive behavior in React/CSS. It reuses the existing Phase 3 shared header/banner/footer.

**Exact visual matching is not verified.** The screenshot's portraits, names, project images, banner, seal, dates and contacts are unverified samples and are not copied into the app. Only published Supabase records appear. Official profiles are linked to the existing `/about/officials` directory. Approved standalone photos are needed for final visual fidelity.

## Database/security
Two tables: `sk_information` and `sk_content`. SK content is logically separated from barangay modules and categorized as announcement, event, project, program, tournament or photo. Public RLS is published-only; anonymous/authenticated browser roles have SELECT only. Server-side SK Admin/Official editing and approvals are deferred to Phase 15. Do not publish private minors' data or unapproved photos. A published SK content record requires a reviewer different from its creator.

## Tests
- [ ] SQL migration applies after prior migrations.
- [ ] Lint, typecheck, build succeed.
- [ ] `/sk` and `/sk/[slug]` work.
- [ ] Draft/rejected SK records are not public.
- [ ] SK navigation, search, project cards and gallery work.
- [ ] No unverified officials or photos appear.
- [ ] 320px, 375px, 768px and desktop layouts checked.
- [ ] Earlier phases and administrator protection remain intact.
- [ ] Visual comparison with approved SK Corner.png completed.

## GitHub
```powershell
git add .
git commit -m "feat: add Phase 9 SK Corner only"
git push origin main
```

This patch has not passed a full live build, Supabase migration or browser visual test. Stop after Phase 9 until validated.
