-- Rollback for 202612290001_publish_content_batch.sql
begin;
drop function if exists public.publish_content_batch(jsonb);
commit;
