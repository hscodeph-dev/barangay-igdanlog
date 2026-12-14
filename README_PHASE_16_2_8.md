# Phase 16.2.8: Image and PDF uploads, Gallery and Documents

Install AFTER Phase 16.2.7 part 2. This phase adds NO database migration: the storage buckets, upload
rules and path rules were created in Phase 16.2.2 (`202612130001_cms_foundation.sql`).

## What it does
- **Image fields** (news, announcements, events, projects, programs, SK items, tournaments, homepage items,
  officials, facilities, gallery photos, albums and video thumbnails) now have a file picker. Choose a JPG, PNG
  or WebP photo up to 5 MB. A "Remove the current file" tick box clears it.
- **Documents** (PDF forms and documents, up to 10 MB) are uploaded the same way, under the Documents sidebar item.
- **Gallery**: Photo Management (upload, description for screen readers, caption, album, category, date taken,
  order), Photo Albums (cover photo, category), Video Management (YouTube and Facebook links only), and
  Gallery Categories.
- **Public pages** show uploaded photos and PDFs through `/media/...` (see below).

## How an upload is checked
1. The file's CONTENT is checked (its first bytes), not its name or the type the browser reports.
   Only JPEG, PNG and WebP pass for images, and only PDF for documents. A renamed program or web page is refused.
2. Size limit: 5 MB for images, 10 MB for PDFs. Empty files are refused.
3. The file is stored under a generated name, `YYYY/MM/<random id>.<ext>`. The original name is never used.
4. It is uploaded with the signed-in user's own session, so the storage rules in the database decide whether
   that user may upload (staff only).
5. The record stores the path, for example `/media/public-images/2026/12/<id>.webp`.

## Serving files
- `/media/<bucket>/<name>` (route `src/app/media/[bucket]/[...path]/route.ts`) returns uploaded files from the two
  PUBLIC buckets only. The path must match the generated-name pattern, or the request gets 404.
- Images are cached for one hour; the sandboxed content header applies to images (PDFs open normally).
- The public helpers (news, events, gallery, projects, SK, contact, tournaments, customization) now accept
  `/media/public-images/...` and `/media/public-documents/...` paths as well as the older `/images/...` paths.

## Install
1. Confirm the storage buckets exist in Supabase: Storage, buckets `public-images` (public) and
   `public-documents` (public). If not, run the 16.2.2 migration again or tell me the error.
2. Copy `src` into the project. Replaces these files:
   - `src/lib/upload/policy.ts` (new), `src/app/media/[bucket]/[...path]/route.ts` (new)
   - `src/lib/cms/registry.ts`, `forms.ts`, `data.ts`, `messages.ts`
   - `src/components/cms/cms-form.tsx`, `cms-module.tsx`
   - `src/app/admin/cms-actions.ts`
   - public helpers: `src/lib/projects.ts`, `sk.ts`, `gallery.ts`, `news.ts`, `events.ts`,
     `website-customization.ts`, `contact.ts`, `tournaments.ts` (one regex line each changed)
   - `src/lib/dashboard-config.ts` (adds Photo Albums and Gallery Categories)
   - tests: `tests/unit/uploads.test.ts`, `gallery.test.ts`, `services.test.ts`
   Check the public helper files first: if you changed them since the earlier versions, apply only the regex change
   (`^\/images\/` becomes `^\/(?:images|media\/public-(?:images|documents))\/`).
3. Run `npm run lint`, `npx tsc --noEmit`, `npm run build`, `npx vitest run`.

## Tests actually run
- Unit: all 11 test files pass, including 9 upload-rule tests (content detection, size, names matching the database
  rule) and gallery tests (YouTube and Facebook link rules, required photo, album choice, public path acceptance).
- Database: no changes in this phase. The last full run (395 checks) passed, including the storage rules.
- `tsc --noEmit`, `eslint`, `npm run build` (includes the new `/media` route): pass.

## Not done yet
- **Rich text editor** (deferred from 16.2.5): needs an editor library and an HTML sanitiser. Planned as its own step.
- **Replacing or deleting files in Storage**: a replaced photo's old file stays in Storage (no harm, but it takes space).
  A clean-up task can remove files no record uses.
- **Private documents and signed links**: the private bucket exists, but no screen uses it yet.
- **Video thumbnails are uploads**; video files themselves are never uploaded (by design).
- **Photo reordering by drag and drop**: order is by number, as elsewhere.
- **Public gallery page**: the data is published and the helpers accept the paths; the gallery page itself was not changed here.

## Not tested (be honest)
- No real upload to your Supabase Storage. The upload path is covered by unit tests and the database rules, not by a live test.
- No browser or signed-in test of the screens or the `/media` route.

## GitHub
git add src README_PHASE_16_2_8.md tests
git commit -m "feat(cms): image and PDF uploads with content checks, gallery and documents screens, media route"
git push origin main
