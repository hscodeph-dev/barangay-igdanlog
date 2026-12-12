# Barangay Igdanlog: Phase 16.1 ONLY CMS Recovery Patch (limited beta)

This is an **additive** patch, not a full cumulative project. It introduces `/admin/cms` and `/admin/cms/[module]` with forms and a Super Admin-only server-side write path. It does not overwrite existing dashboard layouts or public pages.

## Critical limitations
This patch is **NOT a complete fully functional CMS**. The earlier Phase 1–16 schemas differ between modules, and several lack reviewer/creator fields. Some modules may reject publishing until the schema and approval workflow are reconciled. Image/PDF uploads, account management, tournament scoring, rich text, secure granular ownership and full six-role CMS support remain incomplete. Do not deploy to production or add real personal data until these are resolved.

## Installation
1. Back up your existing working Phase 1–16 project and Supabase database.
2. Extract ZIP separately; copy `src` into your project root. No previous source files are included.
3. Keep all earlier files and migrations unchanged. This patch adds `/admin/cms` routes, CMS components, modules, authorization and CSS.
4. Install `server-only` if it is not already present: `npm install server-only`.
5. In `.env.local` add `SUPABASE_SERVICE_ROLE_KEY` **only on the server**. Never use `NEXT_PUBLIC_`, commit it, expose it to browsers, or share it in chat. Use separate nonproduction Supabase credentials for initial testing.
6. Run:
```powershell
npm install
npm run lint
npx tsc --noEmit
npm run build
npm run dev
```
7. Sign in as verified active Super Admin with MFA and open `http://localhost:3000/admin/cms`.
8. Test with non-sensitive dummy records in a separate Supabase development project. Verify unauthorized users cannot read/write via the CMS actions.

## Existing dashboard navigation
The patch deliberately does **not** overwrite the approved six dashboard layouts. Add a link from the existing Super Admin sidebar to `/admin/cms` after reviewing your current sidebar component. The link is navigation only; server-side authorization remains mandatory.

## Security notes
The server action uses a privileged Supabase key after authenticating and checking Super Admin MFA. This is a high-risk integration and must undergo code review. Do not broaden it to other roles until ownership, module assignment and RLS behavior are verified. Publishing must be reviewed and audited. Never use this privileged client from a browser component.

## UI fidelity
Uses the approved dashboard green/navy/white palette, rounded cards, clear labels, responsive forms and clean spacing. It is a separate CMS page and does not replace any of the six approved dashboards. Exact visual matching is not verified because no dedicated CMS editor reference was provided. Review in browser against your dashboard design system.

## Testing checklist
- [ ] Existing Phase 1–16 project still builds and routes load.
- [ ] Super Admin AAL2 required for CMS.
- [ ] Other roles denied access.
- [ ] Draft create/edit works for supported modules.
- [ ] Publishing workflow passes database constraints and approval tests before enablement.
- [ ] Archive action works and is logged.
- [ ] Public pages display only published content.
- [ ] No secret keys exposed in client bundles.
- [ ] UI tested at 320px, 375px, 768px and desktop.
- [ ] No existing dashboard design overwritten.

## GitHub
```powershell
git add .
git commit -m "feat: add Phase 16.1 CMS recovery foundation"
git push origin main
```

This patch has not been built against your actual merged project. Stop and validate before extending it.
