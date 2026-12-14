-- Rollback for 202612240001_website_identity.sql
begin;
drop function if exists public.save_website_identity(text, text);
commit;
