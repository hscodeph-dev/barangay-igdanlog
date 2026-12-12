# Barangay Igdanlog - Phase 16.2.1 Audit and Compatibility Report

Date of audit: 12 December 2026
Input audited: `Barangay_Igdanlog_Phase_16_1_CMS.zip` (the `src` folder, 138 files), plus the Supabase migrations
from the project zip you uploaded earlier (`supabase/migrations/202612100001` to `202612120001`).

## 0. What was and was not verified

**Verified by running it** (scratch copy = your earlier project + the Phase 16.1 `src` copied over it):

| Check | Result |
|---|---|
| `npm install` (same `package.json`) | completed earlier in this session, 380 packages |
| `npx tsc --noEmit` | passed, no errors |
| `npx eslint src` | passed, no errors or warnings |
| `npm run build` (dummy Supabase URL and key) | passed, 34 pages generated, `/admin/cms` and `/admin/cms/[module]` compile |

**Not verified** (be aware of these before trusting the findings below):

- Your **live Supabase database** was not inspected. Findings about the database come from reading the migration files.
  Run `supabase/audit/phase_16_2_1_schema_audit.sql` (included) to confirm the real state.
- No browser, end-to-end, role-by-role, RLS or upload tests were run. None exist yet.
- The SQL audit script was syntax-checked with a PostgreSQL parser (14 statements parse) but was **not executed**
  against a database.
- UI fidelity against your reference images was not checked (only the one dashboard screenshot you sent earlier).
- The 16.1 zip contains no `supabase/` folder, no `package.json`, no `next.config.ts` and no `public/` folder.

## 1. Existing project architecture

- Next.js 16.5.1 (App Router, Turbopack), React 19, TypeScript 5, `@supabase/ssr` 0.12.7, `@supabase/supabase-js` 2.120.
- Tailwind is listed in `package.json`, but every page I read is styled with its own CSS file in `src/styles/`.
- Route protection: `src/proxy.ts` (matcher `/admin/:path*` and `/auth/:path*`) refreshes the session; server pages call
  `requireApprovedUser()` in `src/lib/auth/guard.ts` (user, email confirmed, active profile, role, MFA for Super Admin).
- Public pages read Supabase with the anon key; Row Level Security returns published rows only. They are statically
  generated and revalidated every 60 seconds.
- Admin dashboards: one shared `DashboardShell` and `SectionPage`, configured per role in `src/lib/dashboard-config.ts`.
- CMS (16.1): `src/lib/cms/{modules,permissions,admin-client}.ts`, `src/app/admin/cms/*`, `src/components/admin/cms-editor.tsx`.
- Public images are referenced as local files (`/images/...`) from the Next.js `public/` folder.

## 2. Existing feature inventory

| Area | State |
|---|---|
| Public site (home, about, news, services, projects, SK, events, tournaments, gallery, contact) | Works, read-only from published rows |
| Sign up, sign in, email confirmation, forgot/reset password, pending page | Present |
| Super Admin MFA (enroll and verify) | Present |
| Six dashboards | Overview screens plus section pages. Section pages (from the earlier navigation fix) are **placeholders** |
| Account approval | Database function `review_account` exists. **No screen or action calls it** |
| Website customization page | Local preview only. Nothing is saved |
| Phase 16.1 CMS | 15 generic modules, Super Admin only (see sections 4 to 7) |
| Contact form | Public RPC `submit_contact_inquiry` (works; honeypot and per-email limit only) |
| Image or PDF upload | **None** |
| Tests | **None** |

## 3. Missing CMS functionality (compared with the master prompt)

- Role-based CMS for five of the six roles (Barangay Admin, Barangay Official, SK Admin, SK Official, Content Editor).
- Real approval workflow: submit, notify reviewer, approve, reject with reason, publish, history.
- Image upload, PDF upload, document management, albums, album covers.
- Rich text editor and HTML sanitizing.
- Homepage items (featured lists, quick access, statistics), section ordering and version restore.
- Services children: requirements, procedure steps, forms, settings, categories.
- Officials committees and organizational chart; population statistics; committees.
- Tournaments: teams, players, matches, results with correction history, brackets, standings checks.
- Category pickers (announcement, news, event, program, gallery, service categories cannot be set from the editor).
- User management (list, create, edit, roles, module assignments, suspend, delete, sessions, activity).
- Website customization saving and publishing (settings, appearance, navigation, social links).
- Contact inquiry management, emergency contact reordering, FAQ reordering.
- Version history, approval records and notification tables (do not exist in the database).
- Automated tests of any kind.

## 4. Broken or disconnected admin routes

| # | Finding | Evidence |
|---|---|---|
| R1 | **No sidebar item links to the CMS.** The sidebar still points at the placeholder section pages, so the CMS is unreachable from the dashboard. This is the reason menus "do nothing". | `grep` finds no `/admin/cms` reference outside the CMS files |
| R2 | `/admin/cms` pages render **outside** `DashboardShell`: no sidebar, no top bar, no clock. | `app/admin/cms/page.tsx` |
| R3 | Unauthorized users hit a thrown `Error` and get a generic error page instead of a proper Access Denied or login redirect. | `cmsAccess` and `cmsIdentity` throw; the pages do not catch |
| R4 | Dashboard section pages still show "management workflow pending implementation". | `dashboard-shell.tsx` |
| R5 | Admin routes from the master prompt that do not exist: `/admin/users*`, `/admin/customization/*`, `/admin/cms/approvals`, inquiries, documents. | route table in the build output |

## 5. Database compatibility issues

| # | Severity | Finding |
|---|---|---|
| D1 | **High** | **Audit logging silently fails.** The CMS inserts a `details` column into `activity_logs`, but that table only has `id, actor_id, action, target_id, created_at` (`website_customization_audit` has `details`, `activity_logs` does not). The insert error is never checked, so no CMS audit rows are written. Confirm with query 3 in the audit script. |
| D2 | **High** | **Blank optional text becomes NULL.** The action converts empty strings to `null`, but `excerpt`, `body`, `summary`, `description`, `eligibility`, `fee_information` and similar columns are `NOT NULL DEFAULT ''`. Saving a record with any of these left blank will be rejected by the database. |
| D3 | **High** | **"Published" announcements and news can be invisible.** The public policy requires `publish_at` to be set and not in the future. The editor has `publish_at` as a free text field and does not set it when publishing. |
| D4 | **High** | **Invalid statuses offered.** The editor always shows all six statuses, but `faqs`, `emergency_contacts`, `contact_information` allow only `draft, published, archived`, and `website_settings` only `draft, published`. Other choices fail at the database. |
| D5 | **High** | **Two-person rule blocks a single Super Admin.** `announcements`, `news` and `sk_content` have a CHECK that approved/published rows need `reviewed_by` different from `created_by`. With one Super Admin account, that account can create but never publish those items. |
| D6 | Medium | **Inconsistent approval model.** Only `announcements`, `news`, `sk_content` have `created_by`, `reviewed_by`, `reviewed_at`. Events, projects, programs, services, gallery, officials and others have no creator or reviewer, so ownership and self-approval cannot be enforced for them. No `rejection_reason` column exists anywhere except announcements and news. |
| D7 | **High** | **Uploads are not possible with the current design.** All public image helpers (`news.ts`, `events.ts`, `gallery.ts`, `projects.ts`, `sk.ts`, `contact.ts`, `tournaments.ts`, `website-customization.ts`) accept only `/images/...` files, and database CHECKs on gallery photos, album covers, video thumbnails (`/images/...`) and service forms (`/documents/...pdf`) enforce the same. Files in `public/` cannot be written at runtime on Vercel. Supabase Storage URLs would be rejected by both the app and the database. Only one storage bucket exists (`private-documents`). |
| D8 | Medium | **Date and time handling.** `starts_at`, `ends_at`, `publish_at`, `event_at` are free text, so there is no timezone handling (Philippine Time) and invalid values are only caught by the database. |
| D9 | Medium | **Read access to drafts.** Public policies expose published rows only. Staff have no policy to read drafts, which is why the 16.1 CMS had to use the service-role key. Dashboard counts therefore count published rows only. |
| D10 | Medium | **Contact inquiries unreadable.** The table has no grant and no policy for staff, so the dashboard card shows "Unavailable". |
| D11 | Low | Constraints use `check(...)` text with no names, and several tables lack `updated_at` or `created_by`, which complicates audit history. |

Tables that exist in the migrations but have **no CMS module in 16.1**: `homepage_items`, `service_requirements`,
`service_forms`, `service_settings`, `service_categories`, `population_statistics`, `committees`,
`official_committees`, `gallery_albums`, `contact_information`, `tournaments` and all tournament tables,
`navigation_items`, `website_settings`, `website_appearance`, `social_media_links`, `homepage_customization`,
`announcement_categories`, `news_categories`, `event_categories`, `program_categories`, `gallery_categories`.

## 6. Authentication and authorization issues

| # | Severity | Finding |
|---|---|---|
| A1 | **High** | `cmsAccess()` ends with `if (!superAdmin) throw`, so **every role except Super Admin is blocked from reading or writing** the CMS. The per-role logic above that line is never reached. |
| A2 | **High** | Database privileges for the browser roles are SELECT only. There is no write path (no RPC, no RLS write policy) for Barangay Admin, Official, SK Admin, SK Official or Content Editor. A real multi-role CMS needs either narrowly scoped RPC functions or RLS write policies. |
| A3 | Medium | `review_account` (approve, reject, suspend, reactivate) is implemented in the database but unused by the app. New sign-ups can only be approved by running SQL. |
| A4 | Medium | Content Editor limits depend on `dashboard_module_assignments`, which only allows five module keys (Announcements, News & Updates, Events, Photo Management, Video Management) and has no assignment screen. |
| A5 | Low | Super Admin is limited to **one role per user** by `review_account` (it deletes other roles first). Fine, but user management must respect that. |

## 7. Security observations

| # | Severity | Finding |
|---|---|---|
| S1 | **High** | The CMS writes with `SUPABASE_SERVICE_ROLE_KEY` (`adminDb()`), which **bypasses Row Level Security**. It is guarded by an app-level Super Admin check only. It is `server-only` (good), but any later mistake in the check exposes full database write access. For the multi-role version the privileged client should not be the main write path. |
| S2 | Medium | `select('*')` with `limit(50)` and no search, pagination or column limits in `[module]/page.tsx`. |
| S3 | Medium | Cache invalidation is incomplete: the CMS revalidates only `/` and `/admin/cms`. Public pages are cached for 60 seconds and are not revalidated for `/news`, `/events`, `/services`, `/projects`, `/sk`, `/gallery`, `/about`, `/contact`. Updates appear after up to a minute, or never for pages without a revalidate time. |
| S4 | Medium | Video URL validation uses a hostname allow-list (`youtube.com`, `youtu.be`, `facebook.com`), which is good, but no video ID extraction or embed URL building is done on the server. |
| S5 | Medium | Contact form has a honeypot and a per-email database limit. The migration itself says IP/edge rate limiting and CAPTCHA are still needed for production. |
| S6 | Low | `server-only` is not in `package.json` (README says to install it). The build passes without it, because Next.js handles that import itself; installing it is still harmless. |
| S7 | Low | Two `AuthForm` files exist (`components/auth-form.tsx` and `components/auth/auth-form.tsx`). Login and sign-up import the second one. The first appears unused. Old `site-header.tsx` and `site-footer.tsx` also appear unused. |
| S8 | Info | The strict RLS design (no direct writes, SECURITY DEFINER RPCs with `search_path=''`, MFA checks inside SQL) is a good base to build on. |

## 8. UI preservation checklist (do not change in later subphases)

- Public site: all pages, header, footer, colors, spacing (no changes planned).
- Dashboard: sidebar width and independent scrollbar, green/navy palette, brand block ("Barangay Igdanlog, Taguig City, Metro Manila"),
  top bar with Philippine clock, account block and role label, statistic cards, panels, quick actions, rounded corners, shadows.
- CMS screens must render **inside** `DashboardShell` and reuse its CSS variables and card styles.
- No dashboard footer, and the brand name must not repeat under the page title.
- Note: the 16.1 CMS header has a small label `BARANGAY IGDANLOG · ADMINISTRATION` above its title. Remove it when the CMS moves into the shell.

## 9. Required new files (by subphase)

- 16.2.2: `supabase/migrations/2026121300xx_cms_foundation.sql` (and a rollback file).
- 16.2.3: shared CMS components (list table, filters, status badge, form fields, confirm dialog, upload field), a module registry
  that replaces `src/lib/cms/modules.ts`, and the in-shell CMS route pages.
- 16.2.4 to 16.2.12: one module config plus page per area (homepage, about, officials, news, services, projects/events, SK, tournaments,
  gallery, documents, contact, users, approvals, customization).
- Storage helpers and upload server action; media route or URL helper for Storage files.
- Test files (unit, RLS, role, upload, workflow) under `tests/`.

## 10. Required modified files

- `src/lib/dashboard-config.ts`, `dashboard-shell.tsx`, `section-page.tsx` (sidebar links to real pages, render CMS inside the shell).
- `src/lib/cms/permissions.ts`, `admin-client.ts`, `modules.ts` (remove the Super-Admin-only throw, scope per role, reduce service-role use).
- `src/app/admin/cms/actions.ts` and `cms-editor.tsx` (fix D1 to D5, D8).
- Public data helpers (`news.ts`, `events.ts`, `gallery.ts`, `projects.ts`, `sk.ts`, `contact.ts`, `tournaments.ts`, `website-customization.ts`) to accept Storage URLs.
- `next.config.ts` (allowed image hosts for Storage).
- `src/app/admin/actions.ts` only if account actions are added there.

## 11. Required SQL migrations (additive, no drops)

1. Add `created_by`, `reviewed_by`, `reviewed_at`, `rejection_reason`, `updated_at` where missing (nullable, so existing rows are kept).
2. Add `details jsonb` to `activity_logs` (or move CMS auditing to a proper audit function). Fixes D1.
3. Staff read policies for drafts, scoped by permission; staff grants for `contact_inquiries`. Fixes D9, D10.
4. Scoped write path: SECURITY DEFINER functions (save, submit, approve, reject, publish, archive) that check `has_permission(...)`,
   module assignment and the two-person rule. Fixes A2, D6.
5. Relax file-path CHECK constraints to also allow Storage paths; create Storage buckets and policies. Fixes D7.
6. Content version history and approval records tables. Notification table.
7. Fix status handling for tables with three-state workflows (D4) in the functions rather than in the browser.
8. Rollback script for every migration.

## 12. Implementation order

| Subphase | Content | Depends on |
|---|---|---|
| 16.2.2 | Database and security corrections (section 11), RLS tests | decisions below |
| 16.2.3 | Shared CMS components, sidebar wired to real routes, CMS inside the dashboard shell | 16.2.2 |
| 16.2.4 | Homepage and Barangay Information | 16.2.3 |
| 16.2.5 | News, Announcements, Services (+ rich text) | 16.2.3 |
| 16.2.6 | Projects, Programs, Events | 16.2.3 |
| 16.2.7 | SK Corner, Tournaments (largest piece) | 16.2.3 |
| 16.2.8 | Gallery and Documents (+ Storage) | 16.2.2 (storage) |
| 16.2.9 | Contact, Emergency, FAQ | 16.2.3 |
| 16.2.10 | User management | 16.2.2 |
| 16.2.11 | Approval workflow screens and notifications | 16.2.2 |
| 16.2.12 | Website customization saving/publishing | 16.2.3 |
| 16.2.13 to 16.2.15 | Dashboard integration, security and regression tests, production validation | all |

## 13. Regression testing strategy

- Keep `lint`, `tsc --noEmit` and `build` green after every subphase.
- Before changes: snapshot a list of all public routes and confirm they still return 200 after each subphase.
- Database tests in a separate Supabase project with test accounts for all six roles: each role can only do what the matrix allows;
  anonymous users can read published rows only; drafts, rejected and archived rows never appear publicly.
- Workflow tests: draft, submit, approve, reject (reason required), publish, self-approval blocked.
- Upload tests: wrong type, wrong size, fake extension, path tricks.
- Browser tests (Playwright) for login with MFA, one create-edit-publish flow per module, and the public page showing the result.
- Re-check the UI checklist (section 8) after each subphase.

## 14. Decisions I need from you before 16.2.2

1. **Two-person publishing (D5).** Your database requires a different person to approve than created the content, for announcements, news and SK content.
   Do you want to (a) keep that and use two accounts (for example Super Admin plus a Barangay Admin), or (b) allow a Super Admin to publish their own
   content (this removes a safeguard you built on purpose)?
2. **Where uploads live (D7).** I recommend Supabase Storage (public bucket for images, private bucket for restricted files). This means changing the image-path
   rules in the app and database. Confirm that is acceptable.
3. **Service-role key.** For the multi-role CMS I plan to use scoped database functions called with the signed-in user's session, and keep the service-role key
   only for the few actions that truly need it (creating users, deleting auth accounts). Confirm.
