-- ROLLBACK for 202612300001_hero_cms.sql
begin;

drop function if exists public.homepage_hero_restore_draft(uuid);
drop function if exists public.homepage_hero_publish();
drop function if exists public.homepage_hero_save_draft(jsonb);
drop function if exists public.homepage_hero_validate(jsonb);
drop function if exists public.homepage_hero_check_staff();

-- Restore the original unpublish trigger body (without the hero exemption).
create or replace function public.homepage_unpublish_on_edit()
returns trigger language plpgsql set search_path = '' as $$
begin
  if old.publication_status = 'published' and new.publication_status = 'published'
     and (to_jsonb(new) - array['publication_status','enabled','display_order','updated_at','created_at','id'])
         is distinct from
         (to_jsonb(old) - array['publication_status','enabled','display_order','updated_at','created_at','id'])
  then
    new.publication_status := 'draft';
  end if;
  return new;
end $$;

drop table if exists public.homepage_revisions;
drop table if exists public.homepage_hero_drafts;

alter table public.homepage_sections drop column if exists settings;
alter table public.homepage_sections drop column if exists subtitle;

commit;
