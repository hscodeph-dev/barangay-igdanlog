# Barangay Igdanlog: Phase 10 ONLY patch

This is a standalone Phase 10 Events and Calendar patch to merge into your existing Phase 1-9 project. No previous source, credentials, assets, or global styles are included.

## Files
- REVIEW/REPLACE: `src/app/(public)/events/page.tsx` (the original placeholder route).
- ADD: `src/app/(public)/events/[slug]/page.tsx`.
- ADD: `src/components/public/events-content.tsx`.
- ADD: `src/lib/events.ts`.
- ADD: `src/styles/events.css`.
- ADD: `supabase/migrations/202612100008_events.sql`.

## Merge and install
1. Back up your existing project or commit it to Git.
2. Extract this ZIP separately. Copy the `src` and `supabase` folders into your project root.
3. Review `src/app/(public)/events/page.tsx` before replacing it. This is the only expected existing-file collision.
4. Keep `package.json`, `.env.local`, global CSS, shared header/footer, other pages, Phase 2 authentication and all prior migrations unchanged.
5. Requires Phase 3 `src/components/public/page-banner.tsx` and Phase 2 `@supabase/supabase-js`.
6. Apply `supabase/migrations/202612100008_events.sql` in Supabase SQL Editor **once after migrations 001-007**. Not idempotent.
7. Run Windows PowerShell commands:
```powershell
npm install
npm run lint
npx tsc --noEmit
npm run build
npm run dev
```
8. Open `http://localhost:3000/events`. Test all four tabs, date calendar navigation, category filters, event/tournament detail links, past events, and responsive layout. Recheck earlier pages and admin route protection.

## Approved Events.png visual comparison
The reference shows a dark green Philippine time/social header, white navigation, photographic barangay hall hero with navy/green title and breadcrumb, dark green feature strip, four tabs (Upcoming Events, Tournaments, Past Events, Calendar View), a four-column event card grid, right sidebar calendar and categories, Stay Updated card, tournament sports row, past-event photo gallery, mint Get Involved banner and dark green footer. The patch reproduces the main layout, colors, card structure and calendar controls using React and scoped CSS, while reusing the Phase 3 header/footer/banner.

**Exact visual matching is not verified.** The hall photograph, seal, event photos, poster examples and contact numbers in the screenshot are not independently verified official assets. No screenshot is used as a background. Empty states appear until published Supabase content is available. An approved standalone banner and event images are required for final fidelity.

## Security and scope
Two tables: `event_categories` and `events`. RLS permits public SELECT only for published events; browser roles cannot write. The public events page is informational. Tournament registration, match brackets, team management and score calculations belong to Phase 11, not this patch. Event creation and approval UI will be handled in Phase 15.

## Test checklist
- [ ] SQL migration applied after prior migrations.
- [ ] Lint, typecheck and build pass.
- [ ] Public event/tournament cards and detail routes work.
- [ ] Draft/archived records are hidden from anonymous users.
- [ ] Calendar month navigation and event-day links work.
- [ ] Categories and counts use real records.
- [ ] Past events appear only after their end date.
- [ ] 320px, 375px, 768px and desktop layouts checked.
- [ ] Phases 1-9 remain functional.
- [ ] Final visual comparison against Events.png completed.

## GitHub
```powershell
git add .
git commit -m "feat: add Phase 10 Events and Calendar only"
git push origin main
```

No complete live build, Supabase migration or browser visual test has been performed. Stop after Phase 10 until validation passes.
