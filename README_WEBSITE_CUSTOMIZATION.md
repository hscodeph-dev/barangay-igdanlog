# Phase 16.2.12: Website customization (menu, colours, contact and footer)

Install AFTER Phase 16.2.12b (name and tagline). Requires the base customization tables
(`202612120001_customization.sql`), which the name and tagline step already uses.

## What the Super Admin can change (Appearance & Customization)
- **Navigation menu**: add, remove, reorder, show or hide items (up to 12). Links must be pages on this website.
  The saved menu appears on the public site straight away (after the usual page refresh).
- **Colours**: primary and secondary colour, saved and validated (six-digit hex).
- **Contact, footer and social links**: contact email and phone, footer text, and Facebook, YouTube and TikTok
  links (each shown only when enabled, and must start with https://).
- Each section saves on its own. Only the Super Admin, signed in with MFA, can save. Every save is in the website
  audit log, which records what changed but not the values.

## What visitors see
- The header menu comes from the saved menu (built-in menu used if the site cannot reach the database).
- The footer shows the saved footer text, contact details and enabled social links, next to the existing
  emergency numbers, useful links (from the menu) and legal links.

## Not included yet (be honest)
- **Colours are not applied across the public site yet.** They are saved and validated, but the public pages still
  use their built-in colours. Applying them needs the public styles to read the saved colours; that is the next step.
- **Logo, favicon and hero photo** are not changed here. The hero and logo need the upload picker on this page.
- **Drag and drop** reordering: use the up and down buttons.

## Install
1. Supabase SQL Editor: run `supabase/migrations/202612260001_website_customization.sql` (safe to run twice).
   It also sets the public read rules: visitors see enabled menu items and enabled social links only.
2. Copy `src` into the project. Files:
   - new: `src/app/admin/customization-actions.ts`, `src/components/admin/nav-editor.tsx`,
     `src/components/admin/site-forms.tsx`, `tests/unit/customization.test.ts`
   - replaced: `src/lib/website-customization.ts`, `src/components/layout/public-menu.tsx`,
     `src/components/layout/public-header.tsx`, `src/components/layout/public-footer.tsx`,
     `src/app/admin/customization/page.tsx`, `src/lib/cms/messages.ts`
3. Run `npm run lint`, `npx tsc --noEmit`, `npm run build`, `npx vitest run`.

## Tests actually run
- Database: **556 passed, 0 failed** across all suites. The new suite `140_website_customization_tests.sql` covers the
  menu (order, hidden items, external and duplicate links, limits, role and MFA), colours and hero validation, and
  contact, email and social link checks, visitor visibility, and the audit log.
- Unit: 19 test files pass. Type check, lint and build pass; the build includes the customization page.

## Notes
- The footer keeps its original look and classes. Please check it on a phone.
- The public header and footer now read from the database when it is reachable; if not, the built-in menu is shown.

## Not tested (be honest)
- Not viewed in a browser. Please check the menu editor (add, reorder, hide, save), then the public menu and footer,
  on desktop and phone.

## GitHub
git add src supabase tests README_WEBSITE_CUSTOMIZATION.md
git commit -m "feat(site): editable navigation menu, colours, contact details, footer and social links"
git push origin main
