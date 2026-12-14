import { describe, expect, it } from 'vitest';
import { SOURCES } from '@/components/cms/approval-queue';
import { getModule } from '@/lib/cms/registry';

describe('approval queue sources', () => {
  it('every queue source is a real review module (never a simple or catalog list)', () => {
    for (const s of SOURCES) {
      const def = getModule(s.module);
      expect(def, s.module).toBeDefined();
      const flow = (def!.keyed ? def!.keyed.flow : def!.flow) ?? 'review';
      expect(flow, s.module).toBe('review');
    }
  });
  it('the queue covers announcements, news, events and the SK items', () => {
    const keys = SOURCES.map((s) => s.module);
    for (const k of ['announcements', 'news', 'events', 'sk_announcements', 'barangay_information', 'tournaments']) expect(keys).toContain(k);
  });
});
