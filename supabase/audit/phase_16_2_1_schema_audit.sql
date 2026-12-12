-- Barangay Igdanlog - Phase 16.2.1 READ-ONLY schema audit
-- Run in the Supabase SQL Editor (it runs as the owner role, so it can read catalogs).
-- This script only runs SELECT statements. It changes nothing.
--
-- HOW TO RUN: the SQL Editor shows only the LAST result of a multi-statement run.
-- Select ONE numbered block at a time, press Run, and copy the result.

-- ============================================================
-- 1. Which expected tables exist?
-- ============================================================
select e.table_name,
       case when t.table_name is null then 'MISSING' else 'ok' end as status
from (values
  ('profiles'),('roles'),('permissions'),('role_permissions'),('user_roles'),
  ('account_approvals'),('activity_logs'),('dashboard_module_assignments'),
  ('homepage_sections'),('homepage_items'),('barangay_information'),('officials'),
  ('committees'),('official_committees'),('facilities'),('achievements'),
  ('population_statistics'),('announcement_categories'),('announcements'),
  ('news_categories'),('news'),('event_categories'),('events'),
  ('service_categories'),('services'),('service_requirements'),('service_forms'),
  ('service_settings'),('program_categories'),('projects'),('project_updates'),
  ('programs'),('sk_information'),('sk_content'),('tournament_categories'),
  ('tournaments'),('tournament_teams'),('tournament_players'),
  ('tournament_matches'),('tournament_results'),('tournament_brackets'),
  ('gallery_categories'),('gallery_albums'),('gallery_photos'),('gallery_videos'),
  ('contact_information'),('contact_inquiries'),('emergency_contacts'),('faqs'),
  ('website_settings'),('website_appearance'),('navigation_items'),
  ('social_media_links'),('homepage_customization'),('website_customization_audit')
) as e(table_name)
left join information_schema.tables t
  on t.table_schema = 'public' and t.table_name = e.table_name
order by status desc, e.table_name;

-- ============================================================
-- 2. Ownership / review columns on content tables
--    (true = the column exists)
-- ============================================================
select t.table_name,
       bool_or(c.column_name = 'publication_status') as has_publication_status,
       bool_or(c.column_name = 'created_by')         as has_created_by,
       bool_or(c.column_name = 'reviewed_by')        as has_reviewed_by,
       bool_or(c.column_name = 'reviewed_at')        as has_reviewed_at,
       bool_or(c.column_name = 'rejection_reason')   as has_rejection_reason,
       bool_or(c.column_name = 'publish_at')         as has_publish_at,
       bool_or(c.column_name = 'updated_at')         as has_updated_at
from information_schema.tables t
join information_schema.columns c
  on c.table_schema = t.table_schema and c.table_name = t.table_name
where t.table_schema = 'public'
  and t.table_name in ('announcements','news','events','services','projects','programs',
                       'sk_content','sk_information','gallery_albums','gallery_photos',
                       'gallery_videos','homepage_sections','homepage_items',
                       'barangay_information','officials','facilities','achievements',
                       'population_statistics','tournaments','faqs',
                       'emergency_contacts','contact_information')
group by t.table_name
order by t.table_name;

-- ============================================================
-- 3. Columns of activity_logs (does a "details" column exist?)
-- ============================================================
select column_name, data_type, is_nullable
from information_schema.columns
where table_schema = 'public' and table_name = 'activity_logs'
order by ordinal_position;

-- ============================================================
-- 4. Allowed publication_status values per table (CHECK constraints)
-- ============================================================
select rel.relname as table_name,
       con.conname as constraint_name,
       pg_get_constraintdef(con.oid) as definition
from pg_constraint con
join pg_class rel on rel.oid = con.conrelid
join pg_namespace ns on ns.oid = rel.relnamespace
where ns.nspname = 'public'
  and con.contype = 'c'
  and pg_get_constraintdef(con.oid) ilike '%publication_status%'
order by rel.relname;

-- ============================================================
-- 5. CHECK constraints that restrict file paths (images / documents)
-- ============================================================
select rel.relname as table_name,
       con.conname as constraint_name,
       pg_get_constraintdef(con.oid) as definition
from pg_constraint con
join pg_class rel on rel.oid = con.conrelid
join pg_namespace ns on ns.oid = rel.relnamespace
where ns.nspname = 'public'
  and con.contype = 'c'
  and (pg_get_constraintdef(con.oid) ilike '%/images/%'
    or pg_get_constraintdef(con.oid) ilike '%/documents/%')
order by rel.relname;

-- ============================================================
-- 6. Row Level Security flag per public table
-- ============================================================
select c.relname as table_name, c.relrowsecurity as rls_enabled
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relkind = 'r'
order by c.relrowsecurity, c.relname;

-- ============================================================
-- 7. Table privileges granted to anon / authenticated
--    (look for INSERT / UPDATE / DELETE: normally none expected)
-- ============================================================
select table_name, grantee, string_agg(privilege_type, ', ' order by privilege_type) as privileges
from information_schema.role_table_grants
where table_schema = 'public' and grantee in ('anon', 'authenticated')
group by table_name, grantee
order by table_name, grantee;

-- ============================================================
-- 8. All RLS policies
-- ============================================================
select tablename, policyname, cmd, roles, qual as using_expression, with_check
from pg_policies
where schemaname = 'public'
order by tablename, policyname;

-- ============================================================
-- 9. Functions in the public schema (and whether they are SECURITY DEFINER)
-- ============================================================
select p.proname as function_name,
       pg_get_function_identity_arguments(p.oid) as arguments,
       p.prosecdef as security_definer
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
order by p.proname;

-- ============================================================
-- 10. Storage buckets
-- ============================================================
select id, name, public, file_size_limit, allowed_mime_types
from storage.buckets
order by name;

-- ============================================================
-- 11. Accounts: status and role counts (no personal data shown)
-- ============================================================
select p.account_status, coalesce(r.name, '(no role)') as role, count(*) as accounts
from public.profiles p
left join public.user_roles ur on ur.user_id = p.id
left join public.roles r on r.id = ur.role_id
group by p.account_status, r.name
order by p.account_status, role;

-- ============================================================
-- 12. Module assignments for Content Editors (counts only)
-- ============================================================
select module_key, count(*) as assigned_users
from public.dashboard_module_assignments
group by module_key
order by module_key;

-- ============================================================
-- 13. Published vs total rows for the main content tables
-- ============================================================
select 'announcements' as table_name, count(*) as total,
       count(*) filter (where publication_status = 'published') as published from public.announcements
union all select 'news', count(*), count(*) filter (where publication_status = 'published') from public.news
union all select 'events', count(*), count(*) filter (where publication_status = 'published') from public.events
union all select 'services', count(*), count(*) filter (where publication_status = 'published') from public.services
union all select 'projects', count(*), count(*) filter (where publication_status = 'published') from public.projects
union all select 'programs', count(*), count(*) filter (where publication_status = 'published') from public.programs
union all select 'sk_content', count(*), count(*) filter (where publication_status = 'published') from public.sk_content
union all select 'gallery_photos', count(*), count(*) filter (where publication_status = 'published') from public.gallery_photos
union all select 'gallery_videos', count(*), count(*) filter (where publication_status = 'published') from public.gallery_videos
union all select 'officials', count(*), count(*) filter (where publication_status = 'published') from public.officials
union all select 'homepage_sections', count(*), count(*) filter (where publication_status = 'published') from public.homepage_sections
union all select 'homepage_items', count(*), count(*) filter (where publication_status = 'published') from public.homepage_items
order by 1;

-- ============================================================
-- 14. Published announcements/news that the public site cannot see
--     (the public policy requires publish_at to be set and not in the future)
-- ============================================================
select 'announcements' as table_name, count(*) as published_but_hidden
from public.announcements
where publication_status = 'published' and (publish_at is null or publish_at > now())
union all
select 'news', count(*)
from public.news
where publication_status = 'published' and (publish_at is null or publish_at > now());
