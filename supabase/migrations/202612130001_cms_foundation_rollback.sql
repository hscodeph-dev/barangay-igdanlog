-- ============================================================================
-- ROLLBACK for 202612130001_cms_foundation.sql
--
-- Run this only if you need to undo Phase 16.2.2. It removes the new functions,
-- policies, tables, constraints and storage rules.
--
-- IT DOES NOT remove the extra columns (created_by, reviewed_by, reviewed_at,
-- rejection_reason, updated_at, activity_logs.details). They are harmless and
-- may already contain data. A commented, optional block at the end shows how.
--
-- WARNING: dropping cms_versions, content_approvals and notifications deletes
-- the history recorded since the migration.
-- WARNING: restoring the original file-path rules fails if some rows already use
-- /media/... paths. Change or delete those rows first.
-- ============================================================================
begin;

-- Storage
drop policy if exists cms_storage_insert on storage.objects;
drop policy if exists cms_storage_delete on storage.objects;
drop policy if exists cms_storage_private_read on storage.objects;
drop function if exists public.can_upload(text, text);
drop function if exists public.can_delete_upload(text, text);
-- Only removes the new buckets when they hold no files.
delete from storage.buckets b
 where b.id in ('public-images','public-documents')
   and not exists (select 1 from storage.objects o where o.bucket_id = b.id);

-- File-path rules back to the original /images and /documents only
alter table public.gallery_videos drop constraint if exists gallery_videos_host_chk;
alter table public.gallery_albums drop constraint if exists gallery_albums_cover_path_path_chk;
alter table public.gallery_photos drop constraint if exists gallery_photos_image_path_path_chk;
alter table public.gallery_videos drop constraint if exists gallery_videos_thumbnail_path_path_chk;
alter table public.service_forms drop constraint if exists service_forms_file_path_path_chk;
alter table public.gallery_albums add constraint gallery_albums_cover_path_check
  check (cover_path is null or (cover_path ~ '^/images/[a-zA-Z0-9_./-]+[.](jpg|jpeg|png|webp)$' and position('..' in cover_path) = 0));
alter table public.gallery_photos add constraint gallery_photos_image_path_check
  check (image_path ~ '^/images/[a-zA-Z0-9_./-]+[.](jpg|jpeg|png|webp)$' and position('..' in image_path) = 0);
alter table public.gallery_videos add constraint gallery_videos_thumbnail_path_check
  check (thumbnail_path is null or (thumbnail_path ~ '^/images/[a-zA-Z0-9_./-]+[.](jpg|jpeg|png|webp)$' and position('..' in thumbnail_path) = 0));
alter table public.service_forms add constraint service_forms_file_path_check
  check (file_path ~ '^/documents/[a-zA-Z0-9_./-]+[.]pdf$' and position('..' in file_path) = 0);

-- Contact inquiries back to "no staff access"
drop function if exists public.set_inquiry_status(uuid, text);
drop function if exists public.delete_inquiry(uuid);
drop policy if exists contact_inquiries_staff_read on public.contact_inquiries;
revoke select on public.contact_inquiries from authenticated;

-- Notifications, history and approval records
drop function if exists public.mark_notifications_read(uuid[]);
drop policy if exists notifications_own_read on public.notifications;
drop policy if exists content_approvals_staff_read on public.content_approvals;
drop policy if exists cms_versions_staff_read on public.cms_versions;
drop table if exists public.notifications;
drop table if exists public.content_approvals;
drop table if exists public.cms_versions;

-- Staff read policies
do $$
declare t text;
begin
  foreach t in array array[
    'announcements','news','events','services','projects','programs','gallery_albums','gallery_photos',
    'gallery_videos','barangay_information','officials','facilities','achievements','population_statistics',
    'service_forms','sk_content','sk_information','homepage_sections','homepage_items','faqs',
    'emergency_contacts','contact_information'
  ] loop
    execute format('drop policy if exists %I on public.%I', t || '_staff_read', t);
  end loop;
end $$;

-- Functions (write path)
drop function if exists public.cms_transition(text, uuid, text, text);
drop function if exists public.cms_save(text, uuid, jsonb);
drop function if exists public.cms_snapshot(text, uuid, text);
drop function if exists public.cms_log(text, uuid, jsonb);
drop function if exists public.cms_slugify(text);
drop function if exists public.cms_can_read(text, uuid, text);
drop function if exists public.cms_can(text, text, text);
drop function if exists public.cms_is_singleton(text);
drop function if exists public.cms_cfg(text);

-- Two-person constraints that this migration added
do $$
declare t text;
begin
  foreach t in array array[
    'events','services','projects','programs','gallery_albums','gallery_photos',
    'gallery_videos','barangay_information','officials','facilities','achievements',
    'population_statistics','service_forms','sk_information'
  ] loop
    execute format('alter table public.%I drop constraint if exists %I', t, t || '_two_person_chk');
  end loop;
end $$;

drop index if exists public.activity_logs_created_idx;

commit;

-- ----------------------------------------------------------------------------
-- OPTIONAL and DESTRUCTIVE: remove the extra columns too. Uncomment only if you are
-- sure nobody needs the creator/reviewer information recorded since the migration.
-- ----------------------------------------------------------------------------
-- begin;
-- alter table public.activity_logs drop column if exists details;
-- alter table public.events drop column if exists created_by, drop column if exists reviewed_by,
--   drop column if exists reviewed_at, drop column if exists rejection_reason;
-- (repeat for the other tables listed in section 1 of the migration)
-- commit;
