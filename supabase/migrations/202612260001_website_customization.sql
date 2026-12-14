-- ============================================================================
-- Phase 16.2.12 - Website customization: navigation, appearance, site details (additive)
--
-- Only people with website management (Super Admin, signed in with MFA) can save. Every save is
-- written to the website audit log, which keeps counts and field names, not the values.
-- Visitors read only enabled navigation items and enabled social links.
--
-- ROLLBACK: 202612260001_website_customization_rollback.sql
-- ============================================================================
begin;

-- ---------------------------------------------------------------- public read rules
alter table public.navigation_items enable row level security;
alter table public.social_media_links enable row level security;
drop policy if exists navigation_public_read on public.navigation_items;
create policy navigation_public_read on public.navigation_items for select to anon, authenticated using (enabled = true);
drop policy if exists navigation_staff_read on public.navigation_items;
create policy navigation_staff_read on public.navigation_items for select to authenticated using (public.has_permission('website.manage'));
drop policy if exists social_public_read on public.social_media_links;
create policy social_public_read on public.social_media_links for select to anon, authenticated using (enabled = true);
drop policy if exists social_staff_read on public.social_media_links;
create policy social_staff_read on public.social_media_links for select to authenticated using (public.has_permission('website.manage'));
grant select on public.navigation_items, public.social_media_links to anon, authenticated;

-- ---------------------------------------------------------------- navigation menu
create or replace function public.save_navigation_items(p_items jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_item jsonb;
  v_label text;
  v_href text;
  v_order integer := 0;
  v_count integer;
  v_seen text[] := '{}';
begin
  if auth.uid() is null then raise exception 'Not authenticated'; end if;
  if not public.has_permission('website.manage') then raise exception 'Not authorized'; end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' then raise exception 'The menu must be a list'; end if;
  v_count := jsonb_array_length(p_items);
  if v_count < 1 or v_count > 12 then raise exception 'The menu needs 1 to 12 items'; end if;

  for v_item in select * from jsonb_array_elements(p_items) loop
    v_label := btrim(coalesce(v_item->>'label', ''));
    v_href := btrim(coalesce(v_item->>'href', ''));
    if length(v_label) < 1 or length(v_label) > 40 then raise exception 'Menu label must be 1 to 40 characters'; end if;
    if v_href !~ '^/[a-zA-Z0-9_/-]*$' or length(v_href) > 120 or v_href like '%//%' then
      raise exception 'Link must be a page on this website, starting with /';
    end if;
    if v_href = any (v_seen) then raise exception 'Each menu link can appear only once'; end if;
    v_seen := v_seen || v_href;
  end loop;

  delete from public.navigation_items;
  for v_item in select * from jsonb_array_elements(p_items) loop
    v_order := v_order + 10;
    insert into public.navigation_items(label, href, display_order, enabled)
      values (btrim(v_item->>'label'), btrim(v_item->>'href'), v_order, coalesce((v_item->>'enabled')::boolean, true));
  end loop;

  insert into public.website_customization_audit(actor_id, action, details)
    values (auth.uid(), 'navigation.save', jsonb_build_object('items', v_count));
end $$;

-- ---------------------------------------------------------------- appearance
create or replace function public.save_appearance(p_primary text, p_secondary text, p_hero text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_primary text := upper(btrim(coalesce(p_primary, '')));
  v_secondary text := upper(btrim(coalesce(p_secondary, '')));
  v_hero text := nullif(btrim(coalesce(p_hero, '')), '');
begin
  if auth.uid() is null then raise exception 'Not authenticated'; end if;
  if not public.has_permission('website.manage') then raise exception 'Not authorized'; end if;
  if v_primary !~ '^#[0-9A-F]{6}$' or v_secondary !~ '^#[0-9A-F]{6}$' then
    raise exception 'Colours must be a six-digit hex value, for example #005C40';
  end if;
  if v_hero is not null and v_hero !~ '^/media/public-images/[a-zA-Z0-9_./-]+\.(png|jpg|jpeg|webp)$' then
    raise exception 'The hero image must be an uploaded photo';
  end if;

  insert into public.website_appearance(id, primary_color, secondary_color, hero_path, updated_at)
    values (true, v_primary, v_secondary, v_hero, now())
    on conflict (id) do update set primary_color = excluded.primary_color, secondary_color = excluded.secondary_color,
      hero_path = excluded.hero_path, updated_at = now();

  insert into public.website_customization_audit(actor_id, action, details)
    values (auth.uid(), 'appearance.save', jsonb_build_object('fields', jsonb_build_array('primary_color','secondary_color','hero_path')));
end $$;

-- ---------------------------------------------------------------- site details and social links
create or replace function public.save_site_details(p_email text, p_phone text, p_footer text, p_social jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_email text := nullif(btrim(coalesce(p_email, '')), '');
  v_phone text := nullif(btrim(coalesce(p_phone, '')), '');
  v_footer text := nullif(btrim(coalesce(p_footer, '')), '');
  v_item jsonb;
  v_platform text;
  v_url text;
  v_enabled boolean;
begin
  if auth.uid() is null then raise exception 'Not authenticated'; end if;
  if not public.has_permission('website.manage') then raise exception 'Not authorized'; end if;
  if v_email is not null and (length(v_email) > 254 or v_email !~ '^[^\s@]+@[^\s@]+\.[^\s@]{2,}$') then
    raise exception 'Enter a valid contact email address';
  end if;
  if v_phone is not null and length(v_phone) > 35 then raise exception 'The phone number is too long'; end if;
  if v_footer is not null and length(v_footer) > 300 then raise exception 'The footer text must be at most 300 characters'; end if;

  if p_social is not null then
    if jsonb_typeof(p_social) <> 'array' then raise exception 'Social links must be a list'; end if;
    for v_item in select * from jsonb_array_elements(p_social) loop
      v_platform := v_item->>'platform';
      v_url := btrim(coalesce(v_item->>'url', ''));
      v_enabled := coalesce((v_item->>'enabled')::boolean, false);
      if v_platform not in ('facebook','youtube','tiktok') then raise exception 'Unknown social platform'; end if;
      if v_url <> '' and v_url !~ '^https://' then raise exception 'Social links must start with https://'; end if;
      if v_enabled and v_url = '' then raise exception 'Add the link before showing the % icon', v_platform; end if;
      insert into public.social_media_links(platform, url, enabled)
        values (v_platform, coalesce(nullif(v_url, ''), 'https://'), v_enabled)
        on conflict (platform) do update set url = excluded.url, enabled = excluded.enabled;
    end loop;
  end if;

  insert into public.website_settings(id, contact_email, contact_phone, footer_text, updated_at)
    values (true, v_email, v_phone, v_footer, now())
    on conflict (id) do update set contact_email = excluded.contact_email, contact_phone = excluded.contact_phone,
      footer_text = excluded.footer_text, updated_at = now();

  insert into public.website_customization_audit(actor_id, action, details)
    values (auth.uid(), 'site.save', jsonb_build_object('fields', jsonb_build_array('contact_email','contact_phone','footer_text','social')));
end $$;

revoke all on function public.save_navigation_items(jsonb), public.save_appearance(text, text, text),
  public.save_site_details(text, text, text, jsonb) from public, anon;
grant execute on function public.save_navigation_items(jsonb), public.save_appearance(text, text, text),
  public.save_site_details(text, text, text, jsonb) to authenticated;

commit;
