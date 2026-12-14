# Phase 16.2.7 (part 2): Tournament engine

Install AFTER Phase 16.2.7 part 1.

## What it does
On each tournament's page (Tournament Management, record view):
- **Teams**: add teams with an optional seed (1 is the strongest). Names must be unique in a tournament.
- **Players**: add players to a team, with an optional private contact visible to SK staff only.
- **Bracket**: create the bracket. Standard seeding for the first round.
  - Single elimination: 2, 4, 8, 16 or 32 teams.
  - Double elimination: 4, 8, 16 or 32 teams. Winners bracket, losers bracket, and a grand final (no bracket reset).
  - Round robin: 2 or more teams. Every pair plays once (the circle method).
- **Results**: record the score of each match. Winners move on to their next match; in double elimination,
  losers drop to the losers bracket. Scores are whole numbers 0 to 999, and ties are refused.
- **Corrections**: a reason is required. The old and new scores are kept in the history. A winner cannot be
  changed if the match it feeds into already has a result.
- **Standings**: the existing standings view (wins, losses, points for and against) for published tournaments.

## Rules (enforced in the database, not only in the screen)
- Teams and players can change only before the tournament starts and before the bracket exists.
- Recording results and creating brackets: SK Admin and Super Admin only (the SK approvers).
- Managing teams and players: whoever may draft the tournament (its creator or an approver).
- Players are never visible to visitors. Visitors see teams, matches and standings of published tournaments.
- A tie is refused, because each match needs a winner.

## Decisions
- **Results are recorded by approvers only.** The SK Official cannot record results. Tell me if SK Officials or
  Content Editors should be able to enter scores (the rule is one line to change).
- **Bracket reset** in double elimination is not included: the grand final is decided by one match.
- **No byes**: single and double elimination need exact powers of two (2, 4, 8, 16, 32).

## Not done yet
- **Public bracket and results page** (the visitor-facing view). The data is public, but the public Events page
  does not yet draw brackets. This needs a public component.
- **Champions** on the public page (the final's winner is recorded, but not shown yet).
- **Tournament gallery** (photo album per tournament).
- Teams cannot be removed or reordered after the bracket exists (by design).

## Install
1. Supabase SQL Editor: run `supabase/migrations/202612200001_tournament_engine.sql` (safe to run twice).
2. Copy `src` into the project. These files are replaced:
   - `src/lib/cms/data.ts`, `messages.ts`, `src/app/admin/cms-actions.ts`, `src/components/cms/cms-module.tsx`
   - new: `src/components/cms/tournament-engine-panel.tsx`
   - tests: `tests/unit/tournament.test.ts`
3. Run `npm run lint`, `npx tsc --noEmit`, `npm run build`, `npx vitest run`.

## Tests actually run
- Database: **395 passed, 0 failed** (all earlier suites plus 36 new tournament checks). The new suite
  plays whole tournaments through the database: a single elimination of 4 teams, a double elimination of 4 and of 8
  teams (every match played, all 14 in the 8-team case), a single elimination of 8, and a round robin of 3.
  The migration applies twice, rolls back and re-applies.
- Unit: all 9 test files pass.
- `tsc --noEmit`, `eslint`, `npm run build`: pass.

## Bugs the tests found (and fixed before this package)
1. A table check rejected matches whose teams were not yet known, so no bracket could be created.
2. Staff could not see teams or matches of a draft tournament, so the screen could not list them or record results.

## Not tested (be honest)
- No browser or signed-in test of these screens.
- Not run against your real Supabase project.

## Rollback
- Database: `202612200001_tournament_engine_rollback.sql` (restores the original team-distinct rule).
- Code: restore the previous copies of the replaced files.

## GitHub
git add src supabase tests README_PHASE_16_2_7_PART2.md
git commit -m "feat(cms): tournament engine (teams, players, brackets, results, corrections, standings)"
git push origin main
