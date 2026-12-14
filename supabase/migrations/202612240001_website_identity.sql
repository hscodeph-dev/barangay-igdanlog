-- ============================================================================
-- Phase 16.2.12b - Website name and tagline (additive)
--
-- save_website_identity(): saves the website name and tagline and publishes them, in one
-- step. Only the Super Admin (website management permission, signed in with MFA) can call it.
-- Every save is written to the website audit log (the audit keeps only the lengths, not the text).
--
-- ROLLBACK: drop function if exists public.save_website_identity(text, text);
-- ============================================================================
begin;

create or replace function public.save_website_identity(p_name text, p_tagline text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_name text := btrim(coalesce(p_name, ''));
  v_tag text := btrim(coalesce(p_tagline, ''));
begin
  if auth.uid() is null then raise exception 'Not authenticated'; end if;
  if not public.has_permission('website.manage') then raise exception 'Not authorized'; end if;
  if length(v_name) < 2 or length(v_name) > 100 then raise exception 'Website name must be 2 to 100 characters'; end if;
  if length(v_tag) > 160 then raise exception 'Tagline must be at most 160 characters'; end if;
  if v_name ~ '[<>]' or v_tag ~ '[<>]' then raise exception 'The name and tagline cannot contain < or >'; end if;

  insert into public.website_settings(id, website_name, tagline, publication_status, updated_at)
    values (true, v_name, v_tag, 'published', now())
    on conflict (id) do update set website_name = excluded.website_name, tagline = excluded.tagline,
      publication_status = 'published', updated_at = now();

  insert into public.website_customization_audit(actor_id, action, details)
    values (auth.uid(), 'identity.save', jsonb_build_object('name_length', length(v_name), 'tagline_length', length(v_tag)));
end $$;

revoke all on function public.save_website_identity(text, text) from public, anon;
grant execute on function public.save_website_identity(text, text) to authenticated;

commit;
