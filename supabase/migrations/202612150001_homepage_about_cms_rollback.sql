-- Rollback for 202612150001_homepage_about_cms.sql
begin;
drop trigger if exists homepage_sections_unpublish_on_edit on public.homepage_sections;
drop trigger if exists homepage_items_unpublish_on_edit on public.homepage_items;
drop function if exists public.homepage_unpublish_on_edit();
drop function if exists public.homepage_move_section(uuid, text);
commit;
