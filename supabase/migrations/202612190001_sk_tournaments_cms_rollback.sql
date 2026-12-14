-- ============================================================================
-- Rollback for 202612190001_sk_tournaments_cms.sql
-- Restores the Phase 16.2.2 permission table (without the tournament rows) and removes the
-- tournament staff-read rule and two-person check. The ownership columns are kept (harmless).
-- ============================================================================
begin;

drop policy if exists tournaments_staff_read on public.tournaments;
alter table public.tournaments drop constraint if exists tournaments_two_person_chk;

create or replace function public.cms_cfg(p_table text) returns jsonb
language sql immutable set search_path = '' as $$
  select to_jsonb(c) from (values
    ('announcements','barangay','Announcements','review',true,true,true),
    ('news','barangay','News & Updates','review',true,true,true),
    ('events','barangay','Events','review',true,true,false),
    ('services','barangay',null,'review',false,false,false),
    ('projects','barangay',null,'review',true,false,true),
    ('programs','barangay',null,'review',true,false,true),
    ('gallery_albums','barangay',null,'review',false,false,false),
    ('gallery_photos','barangay','Photo Management','review',true,false,true),
    ('gallery_videos','barangay','Video Management','review',true,false,true),
    ('barangay_information','barangay',null,'review',false,false,false),
    ('officials','barangay',null,'review',false,false,false),
    ('facilities','barangay',null,'review',false,false,false),
    ('achievements','barangay',null,'review',false,false,false),
    ('population_statistics','barangay',null,'review',false,false,false),
    ('service_forms','barangay',null,'review',false,false,false),
    ('sk_content','sk',null,'review',true,true,true),
    ('sk_information','sk',null,'review',false,false,false),
    ('homepage_sections','website',null,'simple',false,false,false),
    ('homepage_items','website',null,'simple',false,false,false),
    ('faqs','website',null,'simple',false,false,false),
    ('emergency_contacts','website',null,'simple',false,false,false),
    ('contact_information','website',null,'simple',false,false,false),
    ('announcement_categories','barangay',null,'catalog',false,false,false),
    ('news_categories','barangay',null,'catalog',false,false,false),
    ('event_categories','barangay',null,'catalog',false,false,false),
    ('program_categories','barangay',null,'catalog',false,false,false),
    ('gallery_categories','barangay',null,'catalog',false,false,false),
    ('service_categories','barangay',null,'catalog',false,false,false)
  ) as c(tbl, scope, module, flow, official_ok, has_slug_unused, editor_unused)
  where c.tbl = p_table
$$;

commit;
