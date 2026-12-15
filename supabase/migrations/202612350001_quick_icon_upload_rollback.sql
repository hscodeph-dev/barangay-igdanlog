-- ROLLBACK for 202612350001_quick_icon_upload.sql: restores the validation from 202612320001_quick_access_cms.sql.
begin;

create or replace function public.homepage_quick_access_validate(p jsonb)
returns void language plpgsql stable set search_path = '' as $$
declare
  c jsonb;
  href text;
  icon text;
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
  end loop;
end $$;

commit;
