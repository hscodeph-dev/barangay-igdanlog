import { describe, expect, it } from 'vitest';
import { dashboardConfig } from '@/lib/dashboard-config';
import { moduleForLabel } from '@/lib/cms/registry';

// Every sidebar item must open a real screen (or a documented redirect). An item with no screen opens blank.
// Items that open a page other than a module screen: the dashboard, the account pages, the public SK page
// (SK Corner), and the customization page. Screens not built yet are listed explicitly (they show a message).
const HREF_ONLY = new Set(['Dashboard', 'My Profile', 'My Submissions', 'Appearance / Customization', 'SK Corner']);
const NOT_BUILT_YET = new Set(['SK Information', 'Backup & Maintenance']);

describe('every sidebar item opens a screen', () => {
  for (const role of ['super_admin', 'barangay_admin', 'sk_admin'] as const) {
    it(`${role}: no sidebar item is missing its screen`, () => {
      const missing = dashboardConfig(role, []).nav
        .filter((n) => !HREF_ONLY.has(n.label) && !NOT_BUILT_YET.has(n.label) && !moduleForLabel(n.label))
        .map((n) => n.label);
      expect(missing).toEqual([]);
    });
  }
});
