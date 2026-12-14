import { describe, expect, it } from 'vitest';
import { dashboardConfig } from '@/lib/dashboard-config';
import { moduleForLabel } from '@/lib/cms/registry';

describe('Published Content', () => {
  it('is in the Super Admin and Barangay Admin sidebars', () => {
    expect(dashboardConfig('super_admin', []).nav.some((n) => n.label === 'Published Content')).toBe(true);
    expect(dashboardConfig('barangay_admin', []).nav.some((n) => n.label === 'Published Content')).toBe(true);
  });
  it('opens its own screen', () => {
    expect(moduleForLabel('Published Content')?.special).toBe('published');
  });
});
