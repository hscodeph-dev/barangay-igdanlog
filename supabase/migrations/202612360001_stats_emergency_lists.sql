-- PHASE 16.2.9: Quick facts (verified population statistics) and emergency information (existing emergency contacts)
-- use the same selection-and-publish machinery as the other homepage lists. Nothing is created or copied.
-- ROLLBACK: 202612360001_stats_emergency_lists_rollback.sql

begin;

alter table public.homepage_list_drafts drop constraint if exists homepage_list_drafts_section_key_check;
alter table public.homepage_list_drafts add constraint homepage_list_drafts_section_key_check
  check (section_key in ('announcements','news','events','tournaments','projects','programs','gallery','statistics','emergency'));

alter table public.homepage_list_revisions drop constraint if exists homepage_list_revisions_section_key_check;
alter table public.homepage_list_revisions add constraint homepage_list_revisions_section_key_check
  check (section_key in ('announcements','news','events','tournaments','projects','programs','gallery','statistics','emergency'));

create or replace function public.homepage_unpublish_on_edit()
returns trigger language plpgsql set search_path = '' as $$
begin
  if old.section_key in ('hero','welcome','introduction','quick_access','announcements','news','events','tournaments','projects','programs','gallery','statistics','emergency') then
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

create or replace function public.homepage_list_table(p_section text)
returns text language sql immutable set search_path = '' as $$
  select case p_section
    when 'announcements' then 'announcements'
    when 'news' then 'news'
    when 'events' then 'events'
    when 'tournaments' then 'tournaments'
    when 'projects' then 'projects'
    when 'programs' then 'programs'
    when 'gallery' then 'gallery_photos'
    when 'statistics' then 'population_statistics'
    when 'emergency' then 'emergency_contacts'
  end
$$;

create or replace function public.homepage_list_cap(p_section text)
returns integer language sql immutable set search_path = '' as $$
  select case p_section
    when 'announcements' then 3
    when 'news' then 3
    when 'events' then 4
    when 'tournaments' then 3
    when 'projects' then 3
    when 'programs' then 4
    when 'gallery' then 6
    when 'statistics' then 4
    when 'emergency' then 4
  end
$$;

create or replace function public.homepage_list_validate(p_section text, p jsonb)
returns void language plpgsql stable set search_path = '' as $$
declare
  it jsonb;
  v_id text;
  ids text[] := '{}';
  cap integer;
begin
  if p_section not in ('announcements','news','events','tournaments','projects','programs','gallery','statistics','emergency') then
    raise exception 'Unknown homepage list.';
  end if;
  if p is null or jsonb_typeof(p) <> 'object' then
    raise exception 'Invalid list content.';
  end if;
  if jsonb_typeof(p->'visible') <> 'boolean' then
    raise exception 'Section visibility is missing.';
  end if;
  if jsonb_typeof(p->'items') <> 'array' then
    raise exception 'List items are missing.';
  end if;

  cap := public.homepage_list_cap(p_section);
  if jsonb_array_length(p->'items') > cap then
    raise exception 'This list can show up to % items.', cap;
  end if;

  for it in select value from jsonb_array_elements(p->'items') loop
    if jsonb_typeof(it) <> 'object' then
      raise exception 'Each list item must be an object.';
    end if;
    if coalesce(it->>'source', '') <> public.homepage_list_table(p_section) then
      raise exception 'That item does not belong in this list.';
    end if;
    v_id := coalesce(it->>'id', '');
    if v_id !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
      raise exception 'Choose items from the list.';
    end if;
    if v_id = any(ids) then
      raise exception 'Each item can appear only once in a list.';
    end if;
    ids := ids || v_id;
    if jsonb_typeof(it->'featured') <> 'boolean' then
      raise exception 'Featured setting is missing.';
    end if;
  end loop;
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
      when 'statistics' then 'Quick Facts'
      when 'emergency' then 'Emergency Information'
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
