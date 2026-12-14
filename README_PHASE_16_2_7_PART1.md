# Phase 16.2.7 (part 1): SK Corner content and tournament records

Install AFTER Phase 16.2.6.

## Status: PART 1 ONLY
Done:
- **SK Announcements, SK Events, SK Projects and Programs, SK Gallery**: each is its own screen and lists only its
  kind of content. Title, summary, text, location, date and time (Philippine time), optional end, status label,
  progress (0 to 100), image path, feature flag, order. Draft, submit, approve, reject with reason, publish,
  archive, search and pagination, with the two-person rule (SK Official submits, SK Admin approves).
- **Tournament records** (Tournament Management): name, sport, format (single elimination, double elimination,
  round robin), category, status (planned, registration open, ongoing, completed, cancelled), description,
  venue, dates (end not before start), registration information, age eligibility, banner path.
  Same review workflow; SK Admin manages them. Barangay roles and SK Officials cannot.
- **Tournament categories**: add, edit, delete.

NOT done yet (Phase 16.2.7 part 2): the tournament engine.
- Teams and players (with private contact details kept out of public pages and minors protected).
- Match scheduling and results, with score validation, and a recorded history of corrections.
- Bracket generation and progression for the three formats (single elimination, double elimination, round robin),
  and the standings calculation.
- Tournament gallery and champions.
- SK Information (the SK overview and quote), which needs a single-record screen.
- SK Officials are already managed through the Officials screen (Phase 16.2.4).

I chose to split this phase because the tournament engine has separate rules (bracket progression, score
rules, correction history, minors' privacy) that each need their own tests. Building them together would
have meant less testing for each.

## Install
1. Supabase SQL Editor: run `supabase/migrations/202612190001_sk_tournaments_cms.sql` (safe to run twice).
2. Copy `src` into the project. These files are replaced:
   - `src/lib/cms/registry.ts`, `src/lib/cms/data.ts`, `src/lib/dashboard-config.ts`
   - tests: `tests/unit/sk.test.ts`, `tests/unit/services.test.ts`
3. Run `npm run lint`, `npx tsc --noEmit`, `npm run build`, `npx vitest run`.

## Tests actually run
- Database: **340 passed, 0 failed** (all earlier suites plus 21 new checks). The migration was applied twice,
  rolled back (permission table restored, verified) and re-applied with no errors.
- Unit: all 8 test files pass.
- `tsc --noEmit`, `eslint`, `npm run build`: pass.

## Not tested (be honest)
- No browser or signed-in test of these screens.
- Not run against your real Supabase project.

## Rollback
- Database: `202612190001_sk_tournaments_cms_rollback.sql`.
- Code: restore the previous copies of the replaced files.

## GitHub
git add src supabase tests README_PHASE_16_2_7_PART1.md
git commit -m "feat(cms): SK content screens and tournament records (part 1)"
git push origin main
