# Barangay Igdanlog: Phase 12 ONLY Gallery Patch

## Scope
Adds the Photo Gallery, Video Gallery, Albums tabs, search/category filters, photo full-screen viewer, video embeds, featured video, sidebar, pagination, and Supabase published-only reads. No earlier-phase files are included.

## Merge into existing Phase 1-11 project
1. Back up or commit your current project.
2. Extract ZIP separately and copy the `src` and `supabase` folders into your project root.
3. **Review before replacing** `src/app/(public)/gallery/page.tsx` (the original placeholder route). This is the only expected existing-file collision.
4. Keep `package.json`, `.env.local`, `src/app/globals.css`, shared public layout, authentication, homepage, other public pages and all earlier SQL migrations unchanged.
5. Requires Phase 3 `src/components/public/page-banner.tsx` and Phase 2 `@supabase/supabase-js`.
6. Apply `supabase/migrations/202612100010_gallery.sql` **once after Phase 11 migration 009**. It is not idempotent.
7. Run:
```powershell
npm install
npm run lint
npx tsc --noEmit
npm run build
npm run dev
```
8. Open `http://localhost:3000/gallery`, test all tabs, search, categories, pagination, photo viewer, video playback, and responsive layout. Recheck Phases 1-11.

## Design reference
Approved `Gallery.png` shows a green time/social bar, white navigation, large photographic hero, navy/green title, tabs (Photo Gallery, Video Gallery, Albums), category chips, four-column photos and video cards, a sidebar with category counts, quote, Share Your Photos and featured video, album cards and dark green footer. The patch recreates these layout structures in React and scoped CSS while reusing the Phase 3 shared header/footer/banner.

**Pixel-perfect matching is not verified.** The screenshot's hall hero, official seal, photo thumbnails and videos are not independently approved standalone assets, so they are not copied. Real published content and approved image files are needed for visual fidelity.

## Video safety
Only YouTube and Facebook metadata are stored, with no direct video file upload. `videoEmbed` strictly checks HTTPS and supported hostnames, creates a YouTube-nocookie embed or Facebook plugin URL and rejects arbitrary iframe HTML. Facebook shortened `fb.watch` URLs are not embedded without trusted resolution. Some original platforms disable embedding; the UI then cannot play the video. **The SQL check only enforces HTTPS and platform choice; production CMS must also validate host and video ID on the server before accepting a URL.**

## Photo safety
Photos reference approved local `/images/` paths, not untrusted remote URLs. There is no browser-side upload form or Storage write permission in this patch. The future Phase 15 CMS must implement authorized uploads, MIME sniffing, file-size limits, consent and approval, especially for images of minors.

## Tests
- [ ] SQL migration applies after 009.
- [ ] Lint, TypeScript and build pass.
- [ ] Draft/archived gallery items are not public.
- [ ] Tabs, filters, pagination, viewer and embeds work.
- [ ] Invalid video URLs are rejected by the embed helper.
- [ ] No direct video uploads are enabled.
- [ ] Gallery layout works at 320px, 375px, 768px and desktop.
- [ ] Earlier pages and Phase 2 security still work.
- [ ] Visual comparison with Gallery.png completed after approved media assets are supplied.

## GitHub
```powershell
git add .
git commit -m "feat: add Phase 12 Gallery only"
git push origin main
```

Build, live migration and browser visual tests have not yet been executed in the user's existing project. Stop after Phase 12 until validated.
