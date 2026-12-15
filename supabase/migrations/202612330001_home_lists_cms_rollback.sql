-- ROLLBACK for 202612330001_home_lists_cms.sql
begin;

drop function if exists public.homepage_list_restore_draft(uuid);
drop function if exists public.homepage_list_publish(text);
drop function if exists public.homepage_list_save_draft(text, jsonb);
drop function if exists public.homepage_list_check_published(text, jsonb);
drop function if exists public.homepage_list_validate(text, jsonb);
drop function if exists public.homepage_list_cap(text);
drop function if exists public.homepage_list_table(text);

-- Restore the exemption list from 202612320001_quick_access_cms.sql.
create or replace function public.homepage_unpublish_on_edit()
returns trigger language plpgsql set search_path = '' as $$
begin
  if old.section_key in ('hero','welcome','introduction','quick_access') then
    return new;
  end if;
  if old.publication_status = 'published' and new.publication_status = 'published'
     and (to_jsonb(new) - array['publication_status','enabled','display_order','updated_at','created_at','id'])
         is distinct from
         (to_jsonb(old) - array['publication_status','enabled','display_order','updated_at','created_at','id'])
  then
    new.publication_status := 'draft';
  end if;
  return new;
end $$;

drop table if exists public.homepage_list_revisions;
drop table if exists public.homepage_list_drafts;

commit;
