// Fixed texts for notices and errors. The address bar only carries a short code
// that is looked up here, so nothing typed by a visitor is ever shown back.

export const noticeTexts: Record<string, string> = {
  saved: 'Saved as a draft.',
  submitted: 'Submitted for approval. A reviewer has been notified.',
  approved: 'Approved. It can now be published.',
  published: 'Published. It will appear on the public website shortly.',
  rejected: 'Rejected and returned to its author.',
  reverted: 'Returned to draft.',
  archived: 'Archived.',
  deleted: 'Deleted.',
  saved_not_submitted: 'Saved as a draft, but it could not be submitted.',
  reordered: 'The order has been updated.',
  committees: 'Committees updated.',
  team_saved: 'Team saved.',
  inquiry_updated: 'Inquiry updated.',
  logs_cleared: 'The selected activity records were cleared.',
  nav_saved: 'The menu is saved and is now live on the website.',
  appearance_saved: 'Colours are saved.',
  site_saved: 'Contact details, footer and social links are saved.',
  identity_saved: 'The website name and tagline are saved and published.',
  notifications_read: 'Notifications marked as read.',
  account_updated: 'Account updated.',
  role_changed: 'Role changed. Module access was updated to match.',
  modules_saved: 'Module access saved.',
  name_saved: 'Name saved.',
  sessions_ended: 'The account has been signed out everywhere.',
  reset_sent: 'A password reset email was sent to that address.',
  invited: 'An invitation was sent. The account waits as pending until it is approved.',
  account_deleted: 'The account was deleted.',
  account_created: 'Account created. An invitation email was sent to set the password.',
  super_created: 'Super Admin account created. An invitation email was sent to set the password.',
  inquiry_deleted: 'Inquiry deleted.',
  contact_saved: 'Contact information saved as a draft.',
  player_saved: 'Player saved.',
  bracket_created: 'Bracket created.',
  result_saved: 'Result saved.',
  requirements: 'Requirements updated.',
  update_saved: 'Update posted. It is now shown on the project page.',
  update_removed: 'Update removed from the project page.',
  shown: 'The section is now shown on the website.',
  hidden: 'The section is now hidden from the website.',
};

export const errorTexts: Record<string, string> = {
  notauth: 'You are not allowed to do this.',
  self: 'A different reviewer must approve or publish this item. You cannot approve your own content.',
  locked: 'Only drafts and rejected items can be edited. Return the item to draft first.',
  reason: 'Enter a reason of at least 3 characters.',
  status: 'This action is not available for the current status. Reload the page and try again.',
  missing: 'This item no longer exists.',
  invalid: 'Some values are not allowed. Check the form and try again.',
  setup: 'The CMS database update has not been applied yet. Ask the administrator to run the latest Supabase migration.',
  failed: 'The action could not be completed. Please try again.',
  duplicate: 'This already exists. Each section can be used only once.',
  tie: 'A match cannot end in a tie. One team must have the higher score.',
  scores: 'Scores must be whole numbers from 0 to 999.',
  teamslocked: 'Teams and players can only be changed before the tournament starts and before its bracket is created.',
  known: 'Both teams must be known before a result can be recorded.',
  nextdone: 'The next match already has a result. Correct that match first.',
  bracket: 'The bracket could not be created. Check the number of teams for this format.',
  upload_type: 'That file is not allowed. Upload a JPG, PNG or WebP image, or a PDF document (the file content is checked).',
  upload_size: 'That file is too large. Images may be up to 5 MB, PDF documents up to 10 MB.',
  upload_empty: 'That file is empty. Choose another file.',
  confirm: 'Nothing was cleared: the confirmation word did not match exactly. Type it as shown.',
  range: 'Check the dates: the end date must not be before the start date.',
  site: 'Please check the values: menu links must be pages on this website, colours must be six-digit hex, social links must start with https://, and the email must be valid.',
  selfguard: 'This change is not allowed. It would affect your own account or the only active Super Admin. Ask another Super Admin.',
  invite_failed: 'The invitation could not be sent. Check the email address, or whether an account already exists for it.',
  reset_failed: 'The password reset email could not be sent. Please try again.',
  delete_failed: 'The account could not be deleted. Please try again.',
  delete_not_configured: 'Account deletion is not set up on this server yet. Add SUPABASE_SERVICE_ROLE_KEY to the server settings (.env.local locally, Vercel Environment Variables online), then restart the site.',
  role_required: 'Choose a role before approving this account.',
  upload_failed: 'The file could not be uploaded. Please try again.',
};

/** Map a database error message to one of the codes above. */
export function classifyError(message: string | undefined | null): keyof typeof errorTexts {
  const m = message ?? '';
  if (/type clear/i.test(m)) return 'confirm';
  if (/end must be after|end date must not be before/i.test(m)) return 'range';
  if (/tie/i.test(m)) return 'tie';
  if (/link must be a page|menu|colours must be|hero image|social|platform|contact email|phone number|footer text|one time|only once|1 to 12|1 to 40/i.test(m)) return 'site';
  if (/website name|tagline|cannot contain/i.test(m)) return 'invalid';
  if (/last active super admin|own (role|account|sessions)|cannot be suspended/i.test(m)) return 'selfguard';
  if (/invalid role|invalid status|unknown module|content editor accounts only|full name must/i.test(m)) return 'invalid';
  if (/only archived inquiries|invalid status/i.test(m)) return 'invalid';
  if (/map_url|contact_information_check/i.test(m)) return 'invalid';
  if (/whole numbers from 0 to 999/i.test(m)) return 'scores';
  if (/next match already has a result/i.test(m)) return 'nextdone';
  if (/both teams must be known/i.test(m)) return 'known';
  if (/teams and players can only be changed|locked once the bracket/i.test(m)) return 'teamslocked';
  if (/need 2, 4, 8, 16|at least 2 teams|at least 2 teams|double elimination needs/i.test(m)) return 'bracket';
  if (/team name|player name|seed must|contact must|cancelled match/i.test(m)) return 'invalid';
  if (/self-approval/i.test(m)) return 'self';
  if (/not authorized|not authenticated|permission denied/i.test(m)) return 'notauth';
  if (/only draft or rejected/i.test(m)) return 'locked';
  if (/reason is required/i.test(m)) return 'reason';
  if (/no publication workflow/i.test(m)) return 'status';
  if (/only approved|only content pending|only drafts can|already (a draft|archived)|archive content before|unpublish or archive/i.test(m)) return 'status';
  if (/not found/i.test(m)) return 'missing';
  if (/duplicate key|unique constraint/i.test(m)) return 'duplicate';
  if (/could not find the function|does not exist|schema cache/i.test(m)) return 'setup';
  if (/check constraint|invalid input|out of range|violates|null value|cannot be set|cannot be changed|invalid file path|too long|invalid data|unknown section|invalid direction|too many|at most 300|title must be|text must be at most|must be between|at most 30 lines/i.test(m)) return 'invalid';
  return 'failed';
}
