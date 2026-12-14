import { describe, expect, it } from 'vitest';
import { dashboardConfig } from '@/lib/dashboard-config';

describe('Super Admin customization links', () => {
  const nav = dashboardConfig('super_admin', []).nav;
  const href = (label: string) => nav.find((n) => n.label === label)?.href;
  it('Navigation Menu and Website Settings are no longer duplicate sidebar items', () => {
    expect(href('Navigation Menu')).toBeUndefined();
    expect(href('Website Settings')).toBeUndefined();
  });
  it('the account states are no longer separate sidebar items', () => {
    expect(href('Pending Approvals')).toBeUndefined();
    expect(href('Active Accounts')).toBeUndefined();
    expect(href('Suspended Accounts')).toBeUndefined();
  });
  it('User Management replaces User & Roles', () => {
    expect(href('User Management')).toBe('/admin/dashboard/user-management');
    expect(href('Users & Roles')).toBeUndefined();
  });
  it('Appearance / Customization opens the page', () => {
    expect(href('Appearance / Customization')).toBe('/admin/customization');
  });
});
