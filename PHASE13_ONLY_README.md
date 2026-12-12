# Barangay Igdanlog: Phase 13 ONLY Contact and Emergency Information

## Merge safely with existing Phases 1-12
1. Back up your existing project or commit changes to Git.
2. Extract ZIP to a temporary folder and copy `src` and `supabase` into your existing project root.
3. REVIEW BEFORE REPLACING `src/app/(public)/contact/page.tsx` (the original placeholder). This is the only expected existing-file collision.
4. All other files are additions. Keep `package.json`, `.env.local`, `src/app/globals.css`, shared layout, authentication, homepage and earlier SQL migrations unchanged.
5. Requires Phase 3 `src/components/public/page-banner.tsx` and Phase 2 `@supabase/supabase-js`.
6. Apply `supabase/migrations/202612100011_contact.sql` in Supabase SQL Editor **once after migration 010**. It is not idempotent.
7. Keep your existing Supabase `.env.local` configuration.
8. Run:
```powershell
npm install
npm run lint
npx tsc --noEmit
npm run build
npm run dev
```
9. Open `http://localhost:3000/contact`. Test contact cards, Google Maps link, form validation/submission, FAQs, emergency information, mobile widths and prior routes.

## UI reference: Contact Us.png
The approved screenshot contains the shared dark green time/social bar, white navigation, wide photographic Barangay Hall hero, Contact Us title, four information cards, a two-column map and contact form, Barangay Hall information, FAQs, five emergency hotline cards, a mint feedback banner and a dark green footer. The patch reproduces the structural hierarchy, navy/green styling, card spacing and responsive layout with React/CSS. The Phase 3 header/footer/banner remain untouched.

**Exact pixel-level matching is not verified.** The screenshot's hall photo, seal, address, contact numbers, Google Maps pin and other official details are unverified samples and are not copied. Real verified content must be published in Supabase. A normal Google Maps URL may not be embeddable in an iframe; if embedding is blocked, use the provided Open in Google Maps link or configure a verified approved embed URL in a future enhancement.

## Database and privacy
Four tables: `contact_information`, `emergency_contacts`, `faqs`, `contact_inquiries`. Public RLS exposes published contact/FAQ/emergency records only. Contact inquiries are private with no direct SELECT grants to browser roles. A security-definer `submit_contact_inquiry` RPC validates input and limits to three submissions per email per hour; the form has a honeypot. This is a **partial anti-spam foundation** only. Production requires IP/edge rate limiting, CAPTCHA or bot detection, retention/deletion policies, monitoring and an authorized admin inquiry workflow (Phase 15). Never expose inquiry contents to anonymous users or AI services.

## Scope and testing
- [ ] SQL migration applies after prior migrations.
- [ ] `npm run lint`, `npx tsc --noEmit`, `npm run build` pass.
- [ ] Contact form rejects invalid input and stores valid inquiries privately.
- [ ] Anonymous users cannot SELECT private inquiries.
- [ ] Rate limit and honeypot behavior verified.
- [ ] Published-only contact, FAQs and emergency contacts display.
- [ ] No unverified hotline or address appears.
- [ ] Mobile 320px/375px, tablet 768px and desktop layouts checked.
- [ ] Existing Phase 1-12 routes and admin security remain functional.
- [ ] Visual comparison with approved Contact Us.png completed after authorized assets are available.

## GitHub
```powershell
git add .
git commit -m "feat: add Phase 13 Contact and Emergency Information only"
git push origin main
```

Build, live migration, privacy and browser visual tests have not yet been executed in your existing project. Stop after Phase 13 until validated.
