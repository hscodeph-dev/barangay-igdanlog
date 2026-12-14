-- ============================================================================
-- Phase 16.2.17 - Publish selected content in one step (additive)
--
-- publish_content_batch(): takes a list of {table, id} and moves each item to published, one at a time,
-- through the SAME rules as the normal workflow (cms_transition): submit, approve, publish. Each item
-- runs in its own step: if one cannot be published (for example, a Barangay Admin's own draft that needs
-- another reviewer), only that item fails and it stays as it was. The result says what happened to each.
-- The function runs with the caller's rights, so nobody can publish what they could not publish one by one.
--
-- ROLLBACK: drop function if exists public.publish_content_batch(jsonb);
-- ============================================================================
begin;

create or replace function public.publish_content_batch(p_items jsonb)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
  it jsonb;
  v_table text;
  v_id uuid;
  v_status text;
  v_ok boolean;
  v_err text;
  v_results jsonb := '[]'::jsonb;
begin
  if auth.uid() is null then raise exception 'Not authenticated'; end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) not between 1 and 200 then
    raise exception 'Choose between 1 and 200 items';
  end if;

  for it in select * from jsonb_array_elements(p_items) loop
    v_ok := false;
    v_err := null;
    v_table := it->>'table';
    begin
      if v_table is null or public.cms_cfg(v_table) is null then raise exception 'Unknown content type'; end if;
      v_id := (it->>'id')::uuid;
      execute format('select publication_status::text from public.%I where id = $1', v_table) into v_status using v_id;
      if v_status is null then raise exception 'Record not found'; end if;
      if v_status in ('rejected', 'archived') then
        raise exception 'This item is %. Return it to draft first.', v_status;
      end if;
      if v_status = 'draft' then
        perform public.cms_transition(v_table, v_id, 'submit', null);
        v_status := 'pending_review';
      end if;
      if v_status = 'pending_review' then
        perform public.cms_transition(v_table, v_id, 'approve', null);
        v_status := 'approved';
      end if;
      if v_status = 'approved' then
        perform public.cms_transition(v_table, v_id, 'publish', null);
        v_status := 'published';
      end if;
      v_ok := true;
    exception when others then
      v_err := sqlerrm;
    end;
    v_results := v_results || jsonb_build_object('table', v_table, 'id', it->>'id', 'ok', v_ok, 'error', v_err);
  end loop;

  return v_results;
end $$;

revoke all on function public.publish_content_batch(jsonb) from public, anon;
grant execute on function public.publish_content_batch(jsonb) to authenticated;

commit;
