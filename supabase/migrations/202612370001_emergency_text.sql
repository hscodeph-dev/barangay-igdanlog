-- PHASE 16.2.10: Emergency information heading and description (optional fields on any list; the admin shows them for emergency only).
-- ROLLBACK: 202612370001_emergency_text_rollback.sql

begin;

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
  if char_length(coalesce(p->>'heading', '')) > 120 then
    raise exception 'The heading must be 120 characters or fewer.';
  end if;
  if char_length(coalesce(p->>'body', '')) > 600 then
    raise exception 'The description must be 600 characters or fewer.';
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
  v_default text;
begin
  perform public.homepage_hero_check_staff();

  select content into d from public.homepage_list_drafts where section_key = p_section;
  if d is null then
    raise exception 'There is no draft to publish.';
  end if;
  perform public.homepage_list_validate(p_section, d);
  perform public.homepage_list_check_published(p_section, d);

  v_default := case p_section
    when 'announcements' then 'Latest Announcements'
    when 'news' then 'Latest News & Updates'
    when 'events' then 'Upcoming Events'
    when 'tournaments' then 'Featured Tournaments'
    when 'projects' then 'Featured Barangay Projects'
    when 'programs' then 'Community Programs'
    when 'statistics' then 'Quick Facts'
    when 'emergency' then 'Emergency Information'
    else 'Photo Highlights'
  end;

  -- Keep the currently published version (including its heading and description) so it can be restored later.
  insert into public.homepage_list_revisions(section_key, content, published_by, published_at)
  select p_section,
         jsonb_build_object('visible', coalesce((settings->>'visible')::boolean, enabled),
                            'items', coalesce(settings->'items', '[]'::jsonb),
                            'heading', title, 'body', body),
         auth.uid(), v_now
  from public.homepage_sections
  where section_key = p_section;

  insert into public.homepage_sections(section_key, title, body, settings, enabled, display_order, publication_status, updated_at)
  values (p_section, coalesce(nullif(d->>'heading', ''), v_default), coalesce(d->>'body', ''),
          jsonb_build_object('items', d->'items', 'visible', (d->>'visible')::boolean),
          true, 0, 'published', v_now)
  on conflict (section_key) do update set
    title = excluded.title, body = excluded.body,
    settings = excluded.settings, enabled = true,
    publication_status = 'published', updated_at = v_now;

  delete from public.homepage_list_drafts where section_key = p_section;
  perform public.cms_log('homepage.list.publish', null, jsonb_build_object('section', p_section));
  return v_now;
end $$;

commit;
