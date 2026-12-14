# Website name and tagline, dark mode, name in the top bar

Install AFTER the Dashboard Theme package.

## What changed
- **Appearance & Customization** (sidebar): change the website name and tagline. A live preview shows
  the header as it will look. Saving publishes straight away, and the public pages refresh at once.
  Only the Super Admin, signed in with MFA, can save. Each save is recorded in the website log
  (the log keeps the lengths of the text, not the text itself).
- **Public header**: shows the saved name (the last word or words in green) and the tagline under it.
  With no tagline, the location line is shown. The footer still uses the built-in name (see below).
- **Admin top bar**: shows the person's full name instead of the email (the email is shown only if no
  name is set). A **Dark mode / Light mode** button switches the admin pages, and the choice is remembered
  on that browser. The public website is not affected.

## Install
1. Supabase SQL Editor: run `supabase/migrations/202612240001_website_identity.sql` (safe to run twice).
2. Copy `src` into the project:
   - new: `src/app/admin/website-actions.ts`, `src/components/admin/identity-form.tsx`,
     `src/components/dashboards/theme-toggle.tsx`, `tests/unit/identity.test.ts`
   - replaced: `src/app/admin/customization/page.tsx`, `src/components/layout/public-header.tsx`,
     `src/lib/dashboard-home.ts`, `src/components/dashboards/dashboard-shell.tsx`,
     `src/styles/dashboard-theme.css`, `src/lib/cms/messages.ts`
3. Run `npm run lint`, `npx tsc --noEmit`, `npm run build`, `npx vitest run`.

## Tests actually run
- Database: **496 passed, 0 failed** (all earlier suites plus 12 new checks: saving, validation, the sign-in
  and role rules, visitors reading the published name, and the audit log).
- Unit: all test files pass (the new identity test included).
- Build, type check and lint pass. The public header became an async server component; the build confirms it.

## Not included / to decide
- **Footer name**: the footer still shows the built-in name. Say if it should use the saved name too.
- **Logo, colours and hero image** on this page are not changed here; they stay in the separate preview.

## Not tested (be honest)
- I have not viewed the new header or dark mode in a browser. Check the public header on desktop and phone, and
  the admin pages in both modes.

## GitHub
git add src supabase tests README_IDENTITY_DARKMODE.md
git commit -m "feat: editable website name and tagline, dark mode for admin pages, full name in top bar"
git push origin main
