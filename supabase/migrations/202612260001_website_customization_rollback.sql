-- Rollback for 202612260001_website_customization.sql
begin;
drop function if exists public.save_navigation_items(jsonb);
drop function if exists public.save_appearance(text, text, text);
drop function if exists public.save_site_details(text, text, text, jsonb);
commit;
