-- ============================================================================
-- Phase 16.2.15 - Header: Instagram social link (additive)
--
-- Adds Instagram as a social platform. The site details function accepts it too.
-- Visitors still see only links that are entered and enabled.
--
-- ROLLBACK: 202612270001_header_instagram_rollback.sql
-- ============================================================================
begin;

alter table public.social_media_links drop constraint if exists social_media_links_platform_check;
alter table public.social_media_links add constraint social_media_links_platform_check
  check (platform in ('facebook','youtube','tiktok','instagram'));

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
      if v_platform not in ('facebook','youtube','tiktok','instagram') then raise exception 'Unknown social platform'; end if;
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

commit;
