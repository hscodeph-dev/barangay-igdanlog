# Fix: "Navigation Menu" and "Website Settings" showed "not available yet"

These two sidebar items had no screen. They now open their sections of the Appearance & Customization page:
- **Navigation Menu** opens the menu editor.
- **Website Settings** opens the contact, footer and social links.

## Install
1. Replace `src/lib/dashboard-config.ts` and `src/app/admin/customization/page.tsx`. Add `tests/unit/sidebar-links.test.ts`.
2. Run `npm run lint`, `npx tsc --noEmit`, `npm run build`, `npx vitest run`, then redeploy.

## Tests actually run
- Unit: 23 test files pass (the three link checks included). Type check, lint and build pass.
- Not checked in a browser yet: click each sidebar item and confirm it opens the right section.
