import { describe, expect, it } from 'vitest';
import { LIST_CAP, LIST_SOURCE, readListContent, validateListContent } from '@/lib/homepage-lists';

const ID_A = '10000000-0000-0000-0000-000000000001';
const ID_B = '10000000-0000-0000-0000-000000000002';

describe('homepage list rules', () => {
  it('each list reads from its own content table', () => {
    expect(LIST_SOURCE.gallery).toBe('gallery_photos');
    expect(LIST_SOURCE.news).toBe('news');
  });

  it('accepts a valid selection from the right table', () => {
    const r = validateListContent('news', {
      visible: true,
      items: [{ source: 'news', id: ID_A, featured: true }],
    });
    expect(r.ok).toBe(true);
  });

  it('refuses items from another table, repeated items and bad ids', () => {
    expect(validateListContent('news', { visible: true, items: [{ source: 'events', id: ID_A, featured: false }] }).ok).toBe(false);
    expect(validateListContent('news', { visible: true, items: [
      { source: 'news', id: ID_A, featured: false }, { source: 'news', id: ID_A, featured: true },
    ] }).ok).toBe(false);
    expect(validateListContent('news', { visible: true, items: [{ source: 'news', id: 'nope', featured: false }] }).ok).toBe(false);
  });

  it('enforces the per-list limit', () => {
    const items = Array.from({ length: LIST_CAP.announcements + 1 }, (_, i) => ({
      source: 'announcements',
      id: `10000000-0000-0000-0000-00000000000${i}`,
      featured: false,
    }));
    expect(validateListContent('announcements', { visible: true, items }).ok).toBe(false);
  });

  it('reads stored selections without trusting their shape', () => {
    const r = readListContent([
      { source: 'news', id: ID_A, featured: true },
      { source: 'news' },
      'junk',
    ], true);
    expect(r.items).toEqual([{ source: 'news', id: ID_A, featured: true }]);
    expect(readListContent([{ source: 'news', id: ID_B, featured: false }], false).visible).toBe(false);
  });
});
