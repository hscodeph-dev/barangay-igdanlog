# Phase 16.2.15: Public header to match the reference design

Install AFTER Phase 16.2.14 (and the Hotfix and Fix Navigation packages).

## What the header now does
- **Top bar (dark green):** circular logo with a thin gold border and "BI" (or your uploaded seal), the name and tagline,
  the live date and time in Philippine Time ("Monday, December 14, 2026 at 02:54:33 AM (PHT)"), and "Follow Us" with
  Facebook, YouTube and Instagram icons.
- **Navigation bar (white):** Home, About, News & Announcements, Services, Projects & Programs, SK Corner, Events, Gallery,
  Contact, in that order. The current page is highlighted in dark green with a 4px green underline.
- **Search:** a pill-shaped box (300 x 42px) on the right. It opens a search of published news, events, services and
  projects at `/search`. Visitors only ever see published items.
- **Smaller screens:** the menu folds into a button; the top bar and search wrap; nothing scrolls sideways.

## Where the content comes from (nothing is invented)
- **Name, tagline and colour:** Appearance & Customization. The top bar uses the saved primary colour (default #005C40,
  very close to the reference #00583F; set it to #00583F for an exact match).
- **Social links:** Website Settings. Only links you enter and enable appear, and each must start with https://.
- **Menu:** the navigation items on the Appearance & Customization page (the built-in list is used if the database is unreachable).
- **Tagline:** shown only if one is saved. The reference "Test tagline" is sample text.

## Install
1. Supabase SQL Editor: run `supabase/migrations/202612270001_header_instagram.sql` (adds Instagram as a platform;
   the site details function accepts it). Safe to run twice.
2. Copy `src` into the project.
   - new: `src/lib/pht-format.ts`, `src/components/layout/header-clock.tsx`, `src/components/layout/header-nav.tsx`,
     `src/components/layout/header-search.tsx`, `src/components/layout/social-icons.tsx`, `src/styles/public-header.css`,
     `src/app/(public)/search/page.tsx`, `tests/unit/header.test.ts`
   - replaced: `src/components/layout/public-header.tsx`, `src/lib/website-customization.ts`,
     `src/app/admin/customization-actions.ts`, `src/app/admin/customization/page.tsx`, `src/components/admin/site-forms.tsx`
3. Add your links on Website Settings (Facebook, YouTube, Instagram) so the icons show.
4. Run `npm run lint`, `npx tsc --noEmit`, `npm run build`, `npx vitest run`.

## Tests actually run
- Database: **581 passed, 0 failed** (full rebuild; 3 new checks for Instagram in `160_header_tests.sql`).
- Unit: 24 test files pass (the date format, the nine links in order, and the social icons included).
- Type check, lint and build pass; the build includes the new `/search` page.

## Not done / please check (be honest)
- **Not compared pixel by pixel in a browser.** Please open the site on desktop, tablet and phone and compare with your screenshot.
- **Alignment:** the menu sits against the search box on the right. In the screenshot the menu starts further left;
  tell me if you want it placed exactly there.
- **Logo:** shows "BI" until you upload a seal (the seal setting in the code is still empty).
- The old search toggle (`public-search.tsx`) and the old menu are no longer used. They can be deleted later.

## GitHub
git add src supabase tests README_HEADER.md
git commit -m "feat(header): match the reference header, live PHT clock, working search, Instagram link"
git push origin main
