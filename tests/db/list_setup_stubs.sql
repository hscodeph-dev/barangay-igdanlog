-- Minimal stand-ins for the content tables that homepage lists read. Only the columns the checks use.
do $$
declare t text;
begin
  foreach t in array array['announcements','news','events','tournaments','projects','programs','gallery_photos'] loop
    execute format('create table public.%I (id uuid primary key default gen_random_uuid(), title text not null default ''x'', publication_status text not null default ''draft'', publish_at timestamptz)', t);
  end loop;
end $$;
