-- Rows that exist BEFORE the Phase 16.2.2 migration (simulates your real data).
insert into public.events(slug,title,starts_at,publication_status) values ('legacy-event','Legacy Event','2026-12-01T09:00:00+08','published');
insert into public.events(slug,title,starts_at,publication_status) values ('legacy-draft-event','Legacy Draft','2026-12-02T09:00:00+08','draft');
insert into public.services(slug,title,description,publication_status) values ('legacy-service','Legacy Service','d','published');
