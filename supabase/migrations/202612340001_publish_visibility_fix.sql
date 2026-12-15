-- PHASE 16.2.7 FIX: hidden quick access and list sections were published with enabled = false.
-- Anonymous visitors cannot read disabled rows, so the public homepage could not tell "hidden" from "not published".
-- The show/hide choice now lives in settings.visible, and the row stays enabled.
-- ROLLBACK: 202612340001_publish_visibility_fix_rollback.sql

begin;

-- Repair rows that were published as hidden before this fix.
update public.homepage_sections
set settings = coalesce(settings, '{}'::jsonb) || jsonb_build_object('visible', false),
    enabled = true
where section_key in ('quick_access','announcements','news','events','tournaments','projects','programs','gallery')
  and enabled = false;

create or replace function public.homepage_quick_access_publish()
returns timestamptz language plpgsql security definer set search_path = '' as $$
declare
  d jsonb;
  v_now timestamptz := now();
begin
  perform public.homepage_hero_check_staff();

  select content into d from public.homepage_quick_access_drafts where section_key = 'quick_access';
  if d is null then
    raise exception 'There is no draft to publish.';
  end if;
  perform public.homepage_quick_access_validate(d);

  insert into public.homepage_quick_access_revisions(section_key, content, published_by, published_at)
  select 'quick_access',
         jsonb_build_object('visible', coalesce((settings->>'visible')::boolean, enabled),
                            'cards', coalesce(settings->'cards', '[]'::jsonb)),
         auth.uid(), v_now
  from public.homepage_sections
  where section_key = 'quick_access';

  insert into public.homepage_sections(section_key, title, body, settings, enabled, display_order, publication_status, updated_at)
  values ('quick_access', 'Quick access links', '',
          jsonb_build_object('cards', d->'cards', 'visible', (d->>'visible')::boolean),
          true, 1, 'published', v_now)
  on conflict (section_key) do update set
    settings = excluded.settings, enabled = true,
    publication_status = 'published', updated_at = v_now;

  delete from public.homepage_quick_access_drafts where section_key = 'quick_access';
  perform public.cms_log('homepage.quick_access.publish', null, '{}'::jsonb);
  return v_now;
end $$;

create or replace function public.homepage_list_publish(p_section text)
returns timestamptz language plpgsql security definer set search_path = '' as $$
declare
  d jsonb;
  v_now timestamptz := now();
begin
  perform public.homepage_hero_check_staff();

  select content into d from public.homepage_list_drafts where section_key = p_section;
  if d is null then
    raise exception 'There is no draft to publish.';
  end if;
  perform public.homepage_list_validate(p_section, d);
  perform public.homepage_list_check_published(p_section, d);

  insert into public.homepage_list_revisions(section_key, content, published_by, published_at)
  select p_section,
         jsonb_build_object('visible', coalesce((settings->>'visible')::boolean, enabled),
                            'items', coalesce(settings->'items', '[]'::jsonb)),
         auth.uid(), v_now
  from public.homepage_sections
  where section_key = p_section;

  insert into public.homepage_sections(section_key, title, body, settings, enabled, display_order, publication_status, updated_at)
  values (
    p_section,
    case p_section
      when 'announcements' then 'Latest Announcements'
      when 'news' then 'Latest News & Updates'
      when 'events' then 'Upcoming Events'
      when 'tournaments' then 'Featured Tournaments'
      when 'projects' then 'Featured Barangay Projects'
      when 'programs' then 'Community Programs'
      else 'Photo Highlights'
    end,
    '', jsonb_build_object('items', d->'items', 'visible', (d->>'visible')::boolean), true, 0, 'published', v_now)
  on conflict (section_key) do update set
    settings = excluded.settings, enabled = true,
    publication_status = 'published', updated_at = v_now;

  delete from public.homepage_list_drafts where section_key = p_section;
  perform public.cms_log('homepage.list.publish', null, jsonb_build_object('section', p_section));
  return v_now;
end $$;

commit;
