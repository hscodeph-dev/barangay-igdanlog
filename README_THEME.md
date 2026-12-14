# Sidebar memory and modern dashboard theme

Install AFTER the "Dashboard Redesign" package (Phase 16.2.12). This package builds on that shell.

## What changed
- **Sidebar keeps its place.** When you open another menu item, the sidebar stays where you scrolled
  (the position is remembered for the session and restored before the page appears).
- **Modern theme on every dashboard screen**: sidebar with a gradient active item and icon chips,
  glass-style top bar, soft shadowed cards with green accent headings, gradient buttons, clearer form
  fields with focus rings, styled file pickers, polished tables and status badges. The forms, lists,
  approvals and user screens all use the same look. Markup and behaviour are unchanged.
- **Top bar**: the "Barangay Igdanlog / Taguig City, Metro Manila" text is no longer in the top bar.
  It remains only in the sidebar brand block.

## About the screenshot
The screenshot shows the older header with the brand text in the top bar. That header is replaced
by the Dashboard Redesign package. If you still see it after copying this package, the redesign
package is not installed yet: install it first.

## Install
Copy `src` into the project:
- new: `src/components/dashboards/sidebar-nav.tsx`, `src/styles/dashboard-theme.css`
- replaced: `src/components/dashboards/dashboard-shell.tsx`

Then run `npm run lint`, `npx tsc --noEmit`, `npm run build`, `npx vitest run`.

## Tests actually run
- Build, type check and lint pass. All 15 unit test files pass.
- Database: unchanged.

## Not tested (be honest)
- I have not viewed the new look in a browser. Please check each menu on desktop and phone, and confirm the
  sidebar position holds when you move between pages. The memory is per browser tab session, so it resets
  when the tab is closed.
