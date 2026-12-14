import { describe, expect, it } from 'vitest';
import { errorTexts } from '@/lib/cms/messages';

describe('account fixes', () => {
  it('a missing service key gives a setup message that names the setting', () => {
    expect(errorTexts.delete_not_configured).toMatch(/SUPABASE_SERVICE_ROLE_KEY/);
  });
  it('approving without a role gives a clear message', () => {
    expect(errorTexts.role_required).toMatch(/Choose a role/);
  });
});
