import { describe, expect, it } from 'vitest';
import { classifyError, errorTexts } from '@/lib/cms/messages';
import { cmsAdminModules, moduleForLabel } from '@/lib/cms/registry';
import { ACCOUNT_ROLES, MODULE_KEYS } from '@/lib/auth/account-rules';

describe('account lists match the database', () => {
  it('the roles an account can be given are the five non-Super-Admin roles', () => {
    expect([...ACCOUNT_ROLES].sort()).toEqual(['barangay_admin', 'barangay_official', 'content_editor', 'sk_admin', 'sk_official']);
  });
  it('the modules a Content Editor can use match the database list', () => {
    expect([...MODULE_KEYS].sort()).toEqual(['Announcements', 'Events', 'News & Updates', 'Photo Management', 'Video Management']);
  });
});

describe('account screens', () => {
  it('the account lists are presets of one screen (pending, active, suspended)', () => {
    expect(cmsAdminModules.users_pending.presetStatus).toBe('pending');
    expect(cmsAdminModules.users_active.presetStatus).toBe('active');
    expect(cmsAdminModules.users_suspended.presetStatus).toBe('suspended');
    expect(cmsAdminModules.users.presetStatus).toBeUndefined();
  });
  it('each account sidebar item opens its screen', () => {
    expect(moduleForLabel('User Management')?.key).toBe('users');
    expect(moduleForLabel('Activity Logs')?.key).toBe('activity');
  });
});

describe('account error messages', () => {
  it('the last-Super-Admin and own-account guards give one clear message', () => {
    expect(classifyError('The last active Super Admin cannot be suspended or rejected')).toBe('selfguard');
    expect(classifyError('You cannot change your own role')).toBe('selfguard');
    expect(classifyError('You cannot delete your own account')).toBe('selfguard');
    expect(errorTexts.selfguard).toMatch(/Ask another Super Admin/);
  });
  it('invalid roles and modules map to the invalid message', () => {
    expect(classifyError('Invalid role')).toBe('invalid');
    expect(classifyError('Unknown module')).toBe('invalid');
  });
});
