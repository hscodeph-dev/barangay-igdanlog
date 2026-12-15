-- PHASE 16.2.8: Custom icon for each quick access card (uploaded image, optional).
-- The card keeps its preset icon key; a custom icon_image takes precedence when it is set.
-- ROLLBACK: 202612350001_quick_icon_upload_rollback.sql

begin;

create or replace function public.homepage_quick_access_validate(p jsonb)
returns void language plpgsql stable set search_path = '' as $$
declare
  c jsonb;
  href text;
  icon text;
  img text;
  n integer;
begin
  if p is null or jsonb_typeof(p) <> 'object' then
    raise exception 'Invalid quick access content.';
  end if;
  if jsonb_typeof(p->'visible') <> 'boolean' then
    raise exception 'Section visibility is missing.';
  end if;
  if jsonb_typeof(p->'cards') <> 'array' then
    raise exception 'Quick access cards are missing.';
  end if;

  n := jsonb_array_length(p->'cards');
  if n > 7 then
    raise exception 'You can show up to 7 quick access cards.';
  end if;
  if (p->>'visible')::boolean and n < 1 then
    raise exception 'A visible section needs at least one card.';
  end if;

  for c in select value from jsonb_array_elements(p->'cards') loop
    if jsonb_typeof(c) <> 'object' then
      raise exception 'Each quick access card must be an object.';
    end if;
    if char_length(coalesce(c->>'title', '')) not between 1 and 60 then
      raise exception 'Card titles must be 1 to 60 characters.';
    end if;
    if char_length(coalesce(c->>'description', '')) > 160 then
      raise exception 'Card descriptions must be 160 characters or fewer.';
    end if;
    href := coalesce(c->>'href', '');
    if href !~ '^/[a-zA-Z0-9/_#?=&.-]{0,199}$' or position('//' in href) > 0 or position('..' in href) > 0 then
      raise exception 'Card destinations must be internal page links such as /services.';
    end if;
    icon := coalesce(c->>'icon', '');
    if icon not in ('services','calendar','megaphone','projects','youth','gallery','emergency','home','info','contact','news','people') then
      raise exception 'Choose an icon from the list.';
    end if;
    if jsonb_typeof(c->'visible') <> 'boolean' then
      raise exception 'Card visibility is missing.';
    end if;

    -- Optional custom icon: must be a well-formed path to an uploaded image in the public-images bucket.
    img := nullif(c->>'icon_image', '');
    if img is not null then
      if img !~ '^[0-9]{4}/[0-9]{2}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}[.](jpg|jpeg|png|webp)$' then
        raise exception 'Invalid icon image.';
      end if;
      if not exists (select 1 from storage.objects where bucket_id = 'public-images' and name = img) then
        raise exception 'The icon image has not been uploaded.';
      end if;
    end if;
  end loop;
end $$;

revoke all on function public.homepage_quick_access_validate(jsonb) from public, anon, authenticated;

commit;
