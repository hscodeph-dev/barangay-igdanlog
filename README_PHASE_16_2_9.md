# Phase 16.2.9: Contact, Emergency information, FAQs and Inquiries

Install AFTER Phase 16.2.8.

## What it does
- **Contact Information** (single record): official phone, email, address, office hours, Google Maps link and
  Barangay Hall photo. Save as a draft, then publish. Editing a published record returns it to draft.
- **FAQs**: question and answer, order. Publish, archive, return to draft, delete (drafts and archived only).
- **Emergency Information**: hotlines with name, phone, description and order. Same publication workflow.
- **Contact Inquiries** (private): list with search by name or subject and a status filter. Open one to read the
  message. Mark in progress, mark resolved, archive, and delete archived inquiries. Only people with the inquiry
  permission can see them; the screen says so when they cannot.

## Rules (database)
- Inquiries are private: visitors cannot read them, and only the inquiry permission lets staff read or change them.
- Status changes and deletions are recorded in the activity log. The log holds the inquiry id and the new status,
  never the name, email or message.
- Changing the text of a published contact record, FAQ or hotline returns it to draft (the same rule as homepage content).
- The Google Maps link must start with https://www.google.com/maps/; email addresses are checked on the form.

## Install
1. Supabase SQL Editor: run `supabase/migrations/202612220001_contact_inquiries_cms.sql` (safe to run twice).
   It adds the inquiry visibility check and the "return to draft on edit" rule for these three tables.
2. Copy `src` into the project. These files are replaced:
   - `src/lib/cms/registry.ts`, `src/lib/cms/messages.ts`, `src/app/admin/cms-actions.ts`
   - `src/components/dashboards/section-page.tsx`
   - new: `src/components/cms/special-screens.tsx`
   - tests: `tests/unit/contact.test.ts`, `tests/unit/services.test.ts`
3. Run `npm run lint`, `npx tsc --noEmit`, `npm run build`, `npx vitest run`.

## Tests actually run
- Database: **423 passed, 0 failed** (all earlier suites plus 16 new checks). The migration was applied twice,
  rolled back and re-applied with no errors. Two bugs were found by the tests and fixed before this package:
  published contact details, FAQs and hotlines could be changed live without review; now they return to draft.
- Unit: all 12 test files pass.
- `tsc --noEmit`, `eslint`, `npm run build`: pass.

## Decisions
- Inquiries are read-only for the message text; staff can only change status, archive and delete.
- Only archived inquiries can be deleted (as the database already required).
- The inquiry screen is shown to the Super Admin in the sidebar; the Barangay Admin reads inquiries through the same
  permission, and the screen opens for any role that has it.

## Not done yet
- Replying to an inquiry from inside the system (the email button opens your mail program with the subject filled in).
- Notifications when a new inquiry arrives.
- Rate limiting and CAPTCHA on the public contact form (noted in the earlier audit; needs an edge or hosting setting).

## Not tested (be honest)
- No browser or signed-in test of these screens.
- Not run against your real Supabase project.

## Rollback
- Database: `202612220001_contact_inquiries_cms_rollback.sql`.
- Code: restore the previous copies of the replaced files.

## GitHub
git add src supabase tests README_PHASE_16_2_9.md
git commit -m "feat(cms): contact information, FAQs, emergency hotlines and private inquiries"
git push origin main
