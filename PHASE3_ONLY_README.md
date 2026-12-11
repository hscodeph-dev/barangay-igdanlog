# Barangay Igdanlog: Phase 3 ONLY patch

This is an additive Phase 3 shared public-layout patch for your existing Phase 1 + Phase 2 project. It does not include any Phase 1 or 2 source, SQL migrations, authentication changes, admin dashboards, homepage content, or package.json.

## Before copying
1. Back up your existing project or commit it to Git.
2. Extract this ZIP separately. Copy its `src` folder into the root of your existing project, keeping the same directory paths.
3. **Only intended existing-file replacement:** `src/app/(public)/layout.tsx`. It replaces the old Phase 1 public header/footer wrapper with Phase 3 components. If you customized this layout, manually merge rather than overwrite.
4. All other files in this patch are additions relative to the original Phase 1-2 project. If you already installed Phase 3 or later, compare before replacing anything.
5. Do not overwrite `.env.local`, `package.json`, `src/app/layout.tsx`, `src/app/globals.css`, existing public page components, or Supabase SQL files. They are not included.
6. No additional dependencies or SQL migration are required beyond the existing Next.js/React project.

## VS Code / PowerShell
```powershell
git status
git add .
git commit -m "backup: before Phase 3 public layout"
# Copy extracted src/ into the existing project, reviewing the public layout replacement.
npm run lint
npx tsc --noEmit
npm run build
npm run dev
```
Visit http://localhost:3000 and all public routes. Test 320px, 375px, 768px and desktop widths. Test mobile menu, About dropdown, keyboard Escape, live Manila clock, search placeholder, footer, breadcrumb (once integrated into page routes), and admin login still working.

## Reference design fidelity
Approved screenshots show a dark green Philippine time/social bar, white seal/brand/navigation header, navy typography, dark green active underline, large barangay hall photographic banners, green-white cards, and dark green multi-column footer. This patch reproduces the shared header/footer proportions and styling in real React/CSS. It **does not** recreate the hall photo or seal from the screenshots; those are not independent licensed assets. No screenshot is used as a background. The logo is a clearly marked `BI` placeholder. Official phone/address/social values are blank until verified.

Set approved standalone seal path and verified contact/social values in `src/constants/public-navigation.ts`. To use an approved standalone banner, extend `src/styles/public-layout.css` `.ig-banner` with a verified image URL from your own `public/images/` folder. Do not publish unverified screenshot sample details.

## Banner integration into later pages
The reusable `PageBanner` is at `src/components/public/page-banner.tsx`. In a page component, import it and render `<PageBanner title="Barangay Services" subtitle="Fast. Transparent. People-Centered." />` above the page content. This patch deliberately does not overwrite your existing page files.

## Scope and testing status
- Included: header, live time, navigation/dropdown, search UI, shared footer, reusable banner, responsive styling.
- Deferred: full functional search, dynamic Supabase site settings, official hall photography, final pixel-level comparison and page-specific content.
- No build or browser tests were completed in this environment. Review visually before marking the UI approved.
