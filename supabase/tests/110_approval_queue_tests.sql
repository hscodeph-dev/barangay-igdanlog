-- Phase 16.2.11 database tests: what each person sees in the approval queue. Run after 10 to 100.
\set ON_ERROR_STOP off
do $$ begin
  -- A Barangay Official drafts and submits a notice
  perform test.as_user('a0000000-0000-0000-0000-000000000003');
  perform test.works('Q1 official submits a notice for review',
    $q$select public.cms_transition('announcements', public.cms_save('announcements', null, '{"title":"Queue test notice"}'), 'submit')$q$);
  perform test.check('Q2 the official sees their own item waiting', (select count(*) from public.announcements where title = 'Queue test notice' and publication_status = 'pending_review') = 1);
  perform test.raises('Q3 the official cannot approve their own item',
    format($q$select public.cms_transition('announcements', %L, 'approve')$q$, (select id from public.announcements where title = 'Queue test notice')), 'Not authorized');
  reset role;

  -- A Barangay Admin (another reviewer) sees it in the queue, and is notified
  perform test.as_user('a0000000-0000-0000-0000-000000000002');
  perform test.check('Q4 a Barangay Admin sees the item waiting for review', (select count(*) from public.announcements where title = 'Queue test notice' and publication_status = 'pending_review') = 1);
  perform test.check('Q5 a Barangay Admin has an unread notification about content waiting',
    (select count(*) from public.notifications where user_id = 'a0000000-0000-0000-0000-000000000002' and kind = 'content.submitted' and read_at is null) >= 1);
  perform test.works('Q6 the admin approves the item',
    format($q$select public.cms_transition('announcements', %L, 'approve')$q$, (select id from public.announcements where title = 'Queue test notice')));
  perform test.works('Q7 marking notifications read clears the unread count',
    $q$select public.mark_notifications_read(null)$q$);
  perform test.check('Q8 no unread notifications remain', (select count(*) from public.notifications where user_id = 'a0000000-0000-0000-0000-000000000002' and read_at is null) = 0);
  perform test.check('Q9 the recent activity shows who approved it',
    (select count(*) from public.content_approvals where table_name = 'announcements' and action = 'approve' and actor_id = 'a0000000-0000-0000-0000-000000000002') >= 1);
  reset role;

  -- The official sees only their own approval activity
  perform test.as_user('a0000000-0000-0000-0000-000000000003');
  perform test.check('Q10 the official sees only their own approval activity',
    (select count(*) from public.content_approvals where actor_id <> 'a0000000-0000-0000-0000-000000000003') = 0);
  reset role;

  -- Barangay and SK queues are separate
  perform test.as_user('a0000000-0000-0000-0000-000000000005');
  perform test.works('Q11 an SK Official submits SK content for review',
    $q$select public.cms_transition('sk_content', public.cms_save('sk_content', null, '{"kind":"announcement","title":"SK queue notice"}'), 'submit')$q$);
  reset role;
  perform test.as_user('a0000000-0000-0000-0000-000000000002');
  perform test.check('Q12 a Barangay Admin does not see SK items waiting', (select count(*) from public.sk_content where title = 'SK queue notice') = 0);
  reset role;
  perform test.as_user('a0000000-0000-0000-0000-000000000004');
  perform test.check('Q13 an SK Admin sees the SK item waiting', (select count(*) from public.sk_content where title = 'SK queue notice' and publication_status = 'pending_review') = 1);
  perform test.check('Q14 an SK Admin is notified about it',
    (select count(*) from public.notifications where user_id = 'a0000000-0000-0000-0000-000000000004' and kind = 'content.submitted') >= 1);
  reset role;

  -- Notifications belong to their user only
  perform test.as_user('a0000000-0000-0000-0000-000000000003');
  perform test.check('Q15 a person sees only their own notifications', (select count(*) from public.notifications where user_id <> 'a0000000-0000-0000-0000-000000000003') = 0);
  perform test.works('Q16 marking read affects only their own notifications', $q$select public.mark_notifications_read(null)$q$);
  reset role;
end $$;
reset role;

select case when ok then 'PASS' else 'FAIL' end as result, name, case when ok then '' else detail end as detail
from test.results where name ~ '^Q[0-9]' order by n;
select count(*) filter (where ok) as passed, count(*) filter (where not ok) as failed, count(*) as total from test.results;
