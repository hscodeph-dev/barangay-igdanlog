# Phase 16.2.12 (completion): saved colour on the public header and footer

Install AFTER Phase 16.2.12 (Website customization).

## What changed
- The saved **primary colour** now applies to the public header bar and the footer.
- Only a valid six-digit hex value is used; anything else falls back to the built-in colour.
- The **secondary colour** is saved but not yet used on the public site.
- **Buttons, links and the other public pages** keep their current colours (lower-risk option, as agreed).

## Install
1. Copy into the project:
   - new: `src/components/layout/brand-colours.tsx`, `tests/unit/brand-colours.test.ts`
   - replaced: `src/components/layout/public-header.tsx`
2. Run `npm run lint`, `npx tsc --noEmit`, `npm run build`, `npx vitest run`.

## Tests actually run
- Unit: 20 test files pass (new colour tests included). Type check, lint and build pass.

## Not tested (be honest)
- Not viewed in a browser. Change the colour on the Appearance & Customization page, then check the public header
  and footer on desktop and phone (refresh once if it does not change right away).

## GitHub
git add src tests README_COLOURS_PUBLIC.md
git commit -m "feat(site): apply saved primary colour to public header and footer"
git push origin main
