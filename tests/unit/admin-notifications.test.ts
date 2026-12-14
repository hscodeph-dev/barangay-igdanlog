import { describe, expect, it } from 'vitest';
import { errorTexts, noticeTexts, classifyError } from '@/lib/cms/messages';
import { ACCOUNT_ROLES } from '@/lib/auth/account-rules';

describe('admin accounts and notifications', () => {
  it('the new account notices are written for people, not code', () => {
    expect(noticeTexts.account_created).toMatch(/invitation/);
    expect(noticeTexts.super_created).toMatch(/Super Admin/);
  });
  it('a Super Admin role is never part of the regular role list', () => {
    expect(ACCOUNT_ROLES as readonly string[]).not.toContain('super_admin');
  });
  it('a refused Super Admin action gives the standard not-allowed message', () => {
    expect(classifyError('Not authorized')).toBe('notauth');
    expect(errorTexts.notauth).toBeTruthy();
  });
});
