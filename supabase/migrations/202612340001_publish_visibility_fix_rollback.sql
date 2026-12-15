-- ROLLBACK for 202612340001_publish_visibility_fix.sql
-- Returns hidden sections to enabled = false. The publish functions revert when the earlier migrations are re-run.
begin;
update public.homepage_sections
set enabled = coalesce((settings->>'visible')::boolean, true),
    settings = settings - 'visible'
where section_key in ('quick_access','announcements','news','events','tournaments','projects','programs','gallery')
  and settings ? 'visible';
commit;
