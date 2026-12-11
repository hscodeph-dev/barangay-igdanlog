# Barangay Igdanlog architecture (target)

- Next.js App Router, React, TypeScript, Tailwind CSS. Server Components for public read views; client components only for interactivity.
- Supabase PostgreSQL for content, Supabase Auth for administrator identities, Supabase Storage for approved images/documents.
- One authenticated admin application, six role-specific dashboard routes. Route handlers and server actions check authorization on the server; database RLS independently enforces least privilege.
- Content workflow: draft -> pending review -> approved -> published; rejection and archiving recorded in audit history. Approval and publishing permissions are separate; no self-approval.
- GitHub source control, Vercel deployments, separate development/preview/production settings.
- No resident accounts or online service processing in initial release. Gallery videos are YouTube/Facebook links only.
- Phase 1 is a static, non-authenticated skeleton. Phase 2 implements the first security boundary before any admin CRUD features are enabled.

## Logical database design (Phase 2 onward)
Identity: profiles, roles, permissions, role_permissions, user_roles, account_approvals, activity_logs.
Barangay: barangay_information, barangay_history, officials, committees, official_committees, facilities, achievements, population_statistics.
Content: announcements, announcement_categories, news, news_categories, events, event_categories, services, service_requirements, documents.
Programs: projects, project_updates, programs, program_categories, sk_information, sk_projects.
Tournaments: tournaments, tournament_categories, tournament_teams, tournament_players, tournament_matches, tournament_results, tournament_standings, tournament_brackets.
Gallery: gallery_albums, gallery_photos, gallery_videos, gallery_categories.
Website: contact_information, contact_inquiries, emergency_contacts, faqs, website_settings, website_appearance, navigation_items, social_media_links, homepage_sections.

Use UUID primary keys, created_at/updated_at, owner and scope fields, constrained status values, foreign keys and indexes. Implement RLS for each exposed table. Private inquiries, account records, player personal data and audit records are never exposed via anonymous SELECT. Public reads use published visibility policies. Privileged operations use carefully scoped server endpoints with independent role checks.

## Security plan
Phase 2: authenticated sessions via @supabase/ssr, verified user identity, pending-by-default accounts, MFA gate for Super Admin, role grants controlled by trusted administrators, RLS deny-by-default, storage bucket policy, bootstrap procedure and audit schema.
Later phases: CSRF-aware mutations, validated input, rate limiting, upload content sniffing, signed private downloads, trusted embed URL allowlists, CSP/security headers, retention rules, dependency auditing and incident procedures. Never trust client role labels.
