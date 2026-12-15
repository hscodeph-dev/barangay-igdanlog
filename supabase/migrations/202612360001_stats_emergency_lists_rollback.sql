-- ROLLBACK for 202612360001_stats_emergency_lists.sql
-- After this, re-run 202612330001_home_lists_cms.sql and 202612340001_publish_visibility_fix.sql
-- to restore the earlier function bodies.
begin;

delete from public.homepage_list_drafts where section_key in ('statistics','emergency');
delete from public.homepage_list_revisions where section_key in ('statistics','emergency');
update public.homepage_sections set publication_status = 'draft' where section_key in ('statistics','emergency');

alter table public.homepage_list_drafts drop constraint if exists homepage_list_drafts_section_key_check;
alter table public.homepage_list_drafts add constraint homepage_list_drafts_section_key_check
  check (section_key in ('announcements','news','events','tournaments','projects','programs','gallery'));
alter table public.homepage_list_revisions drop constraint if exists homepage_list_revisions_section_key_check;
alter table public.homepage_list_revisions add constraint homepage_list_revisions_section_key_check
  check (section_key in ('announcements','news','events','tournaments','projects','programs','gallery'));

commit;
