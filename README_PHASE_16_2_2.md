# Phase 16.2.2 - Database and Security Corrections

This package changes **only the database** (SQL). No application code was changed, so nothing
looks different in the dashboard yet. The new database functions are used by the screens built in
Phase 16.2.3 and later.

## 1. Assumptions I made (you did not answer the three questions)

You asked me to continue without answering, so I used the safest option for each. All are reversible.

| Question | What I did |
|---|---|
| Two-person publishing | **Kept it.** Content must be approved by a different person than its creator. I did not weaken any existing rule. I also added the same rule to events, services, projects, programs, gallery and others. See section 6 for what this means with one admin account. |
| Where uploads live | **Supabase Storage.** Two new public buckets (`public-images`, `public-documents`) plus your existing `private-documents`. The database now also accepts uploaded-file paths that start with `/media/`. |
| Service-role key | The new write path uses **your signed-in session**, not the service-role key. The Phase 16.1 editor still uses the key until Phase 16.2.3 replaces it. |

Tell me if you want any of these changed before 16.2.3.

## 2. What is in this package

| File | What it is |
|---|---|
| `supabase/migrations/202612130001_cms_foundation.sql` | The migration. Run it in the Supabase SQL Editor. |
| `supabase/migrations/202612130001_cms_foundation_rollback.sql` | Undoes the migration (see section 9). |
| `supabase/manual/approve_account_by_sql.sql` | Approves a second account from the SQL Editor (see section 6). |
| `supabase/tests/*` | Database tests that I ran (section 10). Developer use only, never run them on Supabase. To repeat them you need a local PostgreSQL and your earlier migrations: copy this package into your project, then run `bash supabase/tests/run_local_db_tests.sh` from the project root. |
| `docs/TEST_RESULTS_16_2_2.txt` | The full list of test results from my run. |

## 3. Problems from the audit that this fixes

| Audit item | Fix |
|---|---|
| D1 audit log never written | `activity_logs.details` column added, and every CMS action now writes a log row |
| D2 blank fields rejected | Blank optional text uses the column default instead of NULL |
| D3 "published" news invisible | Publishing sets `publish_at` automatically (the public site needs it) |
| D4 invalid statuses | Statuses are controlled by the database per module (website content: draft, published, archived) |
| D6 no owners or reviewers | Creator, reviewer, review date, rejection reason added to events, services, projects, programs, gallery, officials, facilities, achievements, population statistics, service forms, SK information |
| D7 uploads impossible | Storage buckets, upload rules, and `/media/...` path support |
| D9 staff cannot see drafts | Staff read policies: you see your own drafts, approvers see all drafts in their scope |
| D10 inquiries unreadable | Authorized staff can read inquiries and change their status |
| A2 no write path for other roles | `cms_save` and `cms_transition` (scoped, permission-checked) |
| S1 service-role dependence | New write path does not use it |
| Missing history and notifications | New tables `cms_versions`, `content_approvals`, `notifications` |

Not fixed here on purpose: D5 (your decision, see section 6), D8 (timestamps, handled by the forms in 16.2.3), S3 cache
invalidation and the app-side image helpers (16.2.3 and 16.2.8).

## 4. How the new write path works

Browsers cannot write to the content tables directly (that stays blocked). Everything goes through two functions:

```sql
select public.cms_save('announcements', null, '{"title":"Road closure","body":"..."}'::jsonb);  -- create a draft, returns its id
select public.cms_save('announcements', '<id>', '{"excerpt":"New text"}'::jsonb);              -- edit a draft
select public.cms_transition('announcements', '<id>', 'submit');                               -- draft or rejected -> pending_review
select public.cms_transition('announcements', '<id>', 'approve');                              -- pending_review -> approved
select public.cms_transition('announcements', '<id>', 'publish');                              -- approved -> published
select public.cms_transition('announcements', '<id>', 'reject', 'Please add the date');        -- reason required
select public.cms_transition('announcements', '<id>', 'revert');                               -- back to draft (approvers)
select public.cms_transition('announcements', '<id>', 'archive');
select public.cms_transition('announcements', '<id>', 'delete');                               -- only draft, rejected, archived
```

Modules that can be written (an explicit allow-list, nothing else is possible): announcements, news, events, services,
projects, programs, gallery albums/photos/videos, barangay information, officials, facilities, achievements,
population statistics, service forms, SK content, SK information, homepage sections/items, FAQs, emergency contacts,
contact information, and the category lists. Tournaments are added in 16.2.7.

## 5. Who can do what (as implemented and tested)

| Role | Can draft | Can approve / publish |
|---|---|---|
| Super Admin (needs MFA) | everything, including website content (homepage, FAQs, emergency, contact) | everything, but not their own content |
| Barangay Admin | barangay content | barangay content |
| Barangay Official | announcements, news, events, projects, programs, gallery photos and videos | no |
| SK Admin | SK content and SK officials | SK content |
| SK Official | SK content | no |
| Content Editor | only modules assigned to them (Announcements, News & Updates, Events, Photo Management, Video Management) | no |

Pending and suspended accounts can do nothing. A drafter can edit only their own drafts. An approver can edit any
draft in their scope. Published content must be sent back to draft before it can be edited.

## 6. IMPORTANT: publishing with only one admin account

Because the two-person rule is kept, **the Super Admin cannot approve or publish their own content.** With a single
account, nothing can be published. Solution: create a second approver.

1. Ask that person to sign up at `/admin/signup` and confirm their email.
2. Open `supabase/manual/approve_account_by_sql.sql`, replace the email and role (for example `barangay_admin`), and run it in the SQL Editor.
3. Now content created by one of you is approved and published by the other.

(The Super Admin user-management screen in Phase 16.2.10 will replace this manual step.)
If you decide the rule is too strict for you, tell me. I will not remove it without your say-so, because it is a safeguard you chose.

## 7. Security controls

- No direct writes: browsers still have SELECT only on content tables; the new tables are read-only too.
- Allow-listed tables and columns; creator, reviewer, status, dates and slug cannot be set by the caller.
- Permission and scope checks run inside the database for every call (including Super Admin MFA).
- SK and barangay content are kept separate; officials in the SK group belong to the SK scope.
- Self-approval is blocked both in the function and by a database CHECK.
- File paths must be `/images/...`, `/documents/...` or `/media/...`, with no `..`; videos only on YouTube or Facebook over HTTPS.
- Storage uploads must use generated names (`YYYY/MM/<uuid>.<ext>`), type-limited by bucket (images: jpeg, png, webp up to 5 MB; documents: PDF up to 10 MB). Only logged-in staff can upload.
- Every change is recorded in history, approval records and the activity log.
- All new functions have a fixed `search_path` and are not callable by anonymous visitors.

## 8. How to apply it

1. In Supabase, open **SQL Editor**, new query.
2. Paste the whole of `202612130001_cms_foundation.sql` and press **Run**. It is safe to run twice.
3. If it stops with `must be owner of table objects`, only the Storage policies failed. Tell me the exact error and I will give you the dashboard steps for those.
4. Check it worked (each should return rows):
   ```sql
   select proname from pg_proc where proname in ('cms_save','cms_transition','cms_can');
   select id, public from storage.buckets order by id;
   select column_name from information_schema.columns where table_name = 'activity_logs' and column_name = 'details';
   ```
5. Re-run blocks 3, 7 and 8 of the Phase 16.2.1 audit script and send me the results if anything looks odd.

Nothing visible changes in the app after this step. Your existing data is not modified.

## 9. Rollback

Run `202612130001_cms_foundation_rollback.sql`. It removes the new functions, policies, tables, constraints and storage rules, and
restores the original file-path rules. It keeps the extra columns and any buckets that contain files. It deletes the history and notifications
recorded since the migration. If some rows already use `/media/` paths, change or delete them first, or the restore of the old rules will stop with an error.

## 10. Tests that were actually run

**183 tests passed, 0 failed.** Full list: `docs/TEST_RESULTS_16_2_2.txt`.

Environment: PostgreSQL 16.16 on my test machine, with all your earlier migrations applied, a few rows that existed before the migration,
and this migration applied twice before the tests. Supabase's own `auth` and `storage` parts were replaced by small stand-ins.

Covered: no direct writes; every role allowed and denied correctly; pending and suspended accounts; Super Admin without MFA; SK and barangay separation;
Content Editor assignments; field protection and injection attempts; file paths and video hosts; submit, approve, reject (with reason), publish, revert,
archive, delete; self-approval; notifications; history and activity log; public visibility of drafts and published rows; contact inquiries; storage
rules; legacy rows; running the migration twice; rollback and re-apply; the manual approval script.

**Not tested** (be aware): the migration has not been run on your real Supabase project; real Supabase storage uploads; real sign-in sessions and MFA
tokens; any browser or app behaviour; load or performance. These need your project, and some arrive with the app screens in later subphases.

## 11. Troubleshooting

| Message | Meaning |
|---|---|
| `Not authorized` | Your role or assignment does not allow this module, or the Super Admin session has not completed MFA |
| `Self-approval is not allowed` | A different person must approve or publish this content |
| `Only draft or rejected content can be edited` | Return it to draft first (approvers) |
| `A rejection reason is required` | Enter at least 3 characters |
| `Field "x" cannot be set` | The field is protected or does not exist for this module |
| `Invalid file path in "x"` | Use a path starting `/images/`, `/documents/` or `/media/` with no `..` |
| `violates check constraint` | The value is not allowed (for example progress above 100 or a video from another website) |

## 12. GitHub commands

```powershell
git status
git add supabase docs README_PHASE_16_2_2.md
git commit -m "feat(db): add CMS foundation (scoped write functions, history, storage, policies)"
git push origin main
```

## 13. Completion checklist

- [x] Additive migration, rollback and manual approval script written
- [x] 183 database tests executed and passing (local PostgreSQL)
- [x] Migration idempotent, rollback and re-apply verified locally
- [ ] Migration applied to your Supabase project (you)
- [ ] Second approver account created (you)
- [ ] Application screens using the new functions (Phase 16.2.3 onward)
- [ ] Real Supabase Storage upload test (Phase 16.2.8)
- [ ] Production readiness (Phase 16.2.15). **This phase does not make the CMS production-ready.**

Next: reply with `CONTINUE TO PHASE 16.2.3` (shared CMS components and sidebar navigation).
