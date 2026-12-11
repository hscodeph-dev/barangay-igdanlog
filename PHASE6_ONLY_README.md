# Barangay Igdanlog: Phase 6 ONLY patch

This is an additive patch for your existing Phase 1-5 project. It includes only Phase 6 news and announcements source files and the Phase 6 SQL migration. It does not include any prior-phase source, global CSS, layout, credentials or reference screenshots.

## Files and collisions
- REPLACE after reviewing: `src/app/(public)/news/page.tsx` (Phase 1 placeholder).
- ADD: `src/app/(public)/news/[slug]/page.tsx`, `src/components/public/news-list.tsx`, `src/lib/news.ts`, `src/styles/news.css`.
- ADD: `supabase/migrations/202612100004_news.sql`.
- REQUIRES Phase 3 `src/components/public/page-banner.tsx` and Phase 2 `@supabase/supabase-js`.
- Do not overwrite `package.json`, `.env.local`, `src/app/globals.css`, `src/app/(public)/layout.tsx`, homepage, About page, authentication or previous SQL migrations.

## Safe merge
1. Back up your existing Phase 1-5 project, ideally commit it to Git.
2. Extract ZIP into a separate folder.
3. Copy `src` and `supabase` directories into the existing project root, preserving structure. Review the one News route replacement before overwriting.
4. In Supabase SQL Editor, run `202612100004_news.sql` ONCE after earlier migrations (001, 002, 003). It is not idempotent.
5. Retain existing `.env.local` Supabase credentials. Do not place a service role key in NEXT_PUBLIC variables.
6. Run from your project directory:
```powershell
npm install
npm run lint
npx tsc --noEmit
npm run build
npm run dev
```
7. Open `http://localhost:3000/news`. Test search, tabs, category filters, pinned records, detail pages, featured sidebar and pagination. Check 320px, 375px, 768px and desktop widths. Test previous public pages and admin authentication again.

## Design comparison with News.png
The supplied News.png reference shows: a dark green Philippine time/social bar; white brand/navigation row; full-width photographic barangay hall hero with breadcrumb, navy title and green accent; dark green Announcements tab; white News & Updates tab; five horizontal announcement cards with left thumbnails, pinned label, publication dates, category metadata and green outline Read More buttons; right sidebar categories, peach reminder and featured announcement; numbered pagination; and dark green footer.

This patch implements the corresponding page structure, colors, card proportions, sidebar, tabs and pagination. The existing Phase 3 header/footer and shared banner are reused unchanged. The screenshot's barangay hall hero image, seal, example posters and official contact numbers are not included as standalone verified assets. No screenshot is used as a background. The site displays honest placeholders until verified published records and authorized images are added.

**Exact visual matching is not verified.** Compare the running website against News.png after applying the patch. Use independently approved banner and thumbnail assets to complete fidelity.

## Supabase and security
Four new tables: announcement_categories, news_categories, announcements, news. RLS exposes only published content whose `publish_at` is at or before the current time. Browser clients have SELECT only. Approved/published records require a reviewer different from the creator. Admin editing, approval and upload workflows are not implemented in this patch; those interfaces are planned for Phase 15. Only trusted database operators should publish verified content until the CMS exists.

## Known scope limits
- Search and pagination are client-side over up to 500 published entries per type. Server-side pagination and indexed full-text search are needed for larger deployments.
- A published entry without a valid local image path displays a placeholder.
- PDF attachment paths must refer to authorized files under `/documents/`.
- No seeded sample announcements, fabricated news, or unverified contact numbers.
- No live build, migration, browser visual or RLS tests have been completed in this environment.

## Acceptance checks before Phase 7
- [ ] Lint, typecheck, build pass.
- [ ] Migration succeeds in Supabase.
- [ ] Anonymous users cannot read draft, archived or future-scheduled items.
- [ ] Published announcements and news display.
- [ ] Tabs, filters, search, pagination and details work.
- [ ] Category counts reflect real records.
- [ ] Responsive layout matches approved reference closely.
- [ ] Phases 1-5 still work and Phase 2 routes remain protected.

## GitHub
```powershell
git add .
git commit -m "feat: add Phase 6 News and Announcements only"
git push origin main
```
