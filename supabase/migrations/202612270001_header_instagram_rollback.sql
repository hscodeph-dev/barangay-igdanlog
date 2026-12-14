-- Rollback for 202612270001_header_instagram.sql
begin;
delete from public.social_media_links where platform = 'instagram';
alter table public.social_media_links drop constraint if exists social_media_links_platform_check;
alter table public.social_media_links add constraint social_media_links_platform_check
  check (platform in ('facebook','youtube','tiktok'));
commit;
