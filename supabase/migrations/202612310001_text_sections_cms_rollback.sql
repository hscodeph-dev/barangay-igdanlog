-- ROLLBACK for 202612310001_text_sections_cms.sql
begin;

drop function if exists public.homepage_text_restore_draft(uuid);
drop function if exists public.homepage_text_publish(text);
drop function if exists public.homepage_text_save_draft(text, jsonb);
drop function if exists public.homepage_text_validate(text, jsonb);

-- Restore the hero-only exemption from 202612300001_hero_cms.sql.
create or replace function public.homepage_unpublish_on_edit()
returns trigger language plpgsql set search_path = '' as $$
begin
  if old.section_key = 'hero' then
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

drop table if exists public.homepage_text_revisions;
drop table if exists public.homepage_text_drafts;

commit;
