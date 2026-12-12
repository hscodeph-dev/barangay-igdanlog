# Barangay Igdanlog: Phase 11 ONLY Tournament Foundation Patch

## What is included
- Public tournament listing and detail routes, sport filtering, team cards, published match schedules, bracket-column display and standings.
- Database schema for tournaments, categories, teams, players, matches, results audit records and brackets, with public read RLS.
- Read-only standings view calculated from completed match scores.
- Responsive green/navy styling following the tournament section of the approved `Events.png` reference.

## Important scope limitation
This is **not the fully completed tournament management engine** from the master prompt. Single/double elimination automatic progression, round-robin fixture generation, authenticated result submission, score correction workflows, admin forms and secure player-management operations are **not implemented**. These must be completed and tested before Phase 11 can be accepted as finished. The schema stores bracket formats and next-match references, but does not automatically advance winners. No fake match results or team data are seeded.

## Merge with your existing Phases 1-10
1. Commit or back up the project.
2. Extract ZIP separately and copy `src` and `supabase` folders into the existing project root.
3. All files are **new relative to the earlier Phase 1-10 patches**, assuming you have not independently created `/tournaments` routes or similarly named files. Review collisions before copying.
4. Existing `/events` routes are deliberately untouched. To link tournaments from your Events page, manually add a link to `/tournaments`; do not overwrite Phase 10 files.
5. Keep `package.json`, `.env.local`, global CSS, authentication, header/footer and previous migrations unchanged.
6. Requires Phase 3 `src/components/public/page-banner.tsx` and Phase 2 `@supabase/supabase-js`.
7. In Supabase SQL Editor, apply `supabase/migrations/202612100009_tournaments.sql` **once after migration 008**. This SQL is not idempotent.
8. Run:
```powershell
npm install
npm run lint
npx tsc --noEmit
npm run build
npm run dev
```
9. Open `http://localhost:3000/tournaments` and test public listing, sport filtering and detail pages. Verify prior routes still work.

## Security
RLS public reads require published tournaments. Private player records and score correction audit records have no browser SELECT grants. No client-side writes are granted. Do not manually populate player personal information or expose minors' details. Future score recording must use trusted server-side role/assignment authorization, transaction locking and audit logging.

## Visual reference
The `Events.png` reference shows green/white navigation, a hero banner, tournament image cards, status badges, sport categories, outlined View Details buttons and a dark green footer. The new pages reuse the approved shared header/footer/banner and provide matching green/navy card styling. Exact pixel-level matching is not verified. Official photos, seal, banner and example event details are not assumed to be valid standalone assets.

## Acceptance checks
- [ ] SQL migration applies after Phase 10.
- [ ] Build, lint and typecheck pass.
- [ ] Published-only RLS works, private players/audit logs remain hidden.
- [ ] Standings agree with actual completed match results.
- [ ] Tournament detail routes display real teams and match rounds.
- [ ] Responsive layout tested at 320px, 375px, 768px and desktop.
- [ ] Previous Phase 1-10 functionality remains intact.
- [ ] Automatic bracket progression and score correction authorization are completed separately before calling Phase 11 done.
- [ ] Visual comparison with approved Events.png completed.

## GitHub
```powershell
git add .
git commit -m "feat: add Phase 11 tournament foundation"
git push origin main
```

No complete build, live SQL migration, or browser visual test has been performed. Stop after this patch until validation and remaining tournament engine work are completed.
