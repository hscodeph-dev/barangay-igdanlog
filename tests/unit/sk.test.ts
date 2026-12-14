import { describe, expect, it } from 'vitest';
import { parseForm, type FormSource } from '@/lib/cms/forms';
import { cmsSkModules, cmsModules, getModule, listConfigOf, moduleForLabel } from '@/lib/cms/registry';

const src = (o: Record<string, string>): FormSource => ({ get: (n: string) => (n in o ? o[n] : null) });

describe('SK content screens', () => {
  it('each SK screen lists only its own kind of content', () => {
    expect(listConfigOf(cmsSkModules.sk_announcements).filter).toEqual({ column: 'kind', value: 'announcement' });
    expect(listConfigOf(cmsSkModules.sk_events).filter).toEqual({ column: 'kind', value: 'event' });
    expect(listConfigOf(cmsSkModules.sk_projects).filter).toEqual({ column: 'kind', value: 'project' });
    expect(listConfigOf(cmsSkModules.sk_gallery).filter).toEqual({ column: 'kind', value: 'photo' });
  });
  it('the kind is fixed by a single-option field, so a new item always has the right kind', () => {
    for (const m of Object.values(cmsSkModules).filter((x) => x.table === 'sk_content')) {
      const kind = m.fields.find((f) => f.name === 'kind')!;
      expect(kind.options).toHaveLength(1);
    }
  });
  it('an SK event cannot end before it starts', () => {
    const m = cmsSkModules.sk_events;
    const bad = parseForm(m.fields, src({ kind: 'event', title: 'x', summary: '', body: '', location: '', event_at: '2026-12-15T16:00', ends_at: '2026-12-15T13:00', status_label: '', progress_percent: '', image_path: '', featured: '', display_order: '' }), m.crossCheck);
    expect(bad.ok).toBe(false);
  });
  it('is reachable from the SK sidebar labels', () => {
    expect(moduleForLabel('SK Announcements')?.key).toBe('sk_announcements');
    expect(moduleForLabel('SK Events')?.key).toBe('sk_events');
    expect(moduleForLabel('SK Projects & Programs')?.key).toBe('sk_projects');
    expect(moduleForLabel('SK Gallery')?.key).toBe('sk_gallery');
  });
});

describe('tournament records', () => {
  const t = cmsModules.tournaments ?? getModule('tournaments')!;
  it('format and status choices match the database exactly', () => {
    expect(t.fields.find((f) => f.name === 'format')!.options!.map((o) => o.value).sort()).toEqual(['double_elimination', 'round_robin', 'single_elimination']);
    expect(t.fields.find((f) => f.name === 'status')!.options!.map((o) => o.value).sort()).toEqual(['cancelled', 'completed', 'ongoing', 'planned', 'registration_open']);
  });
  it('is reachable from the Tournament Management sidebar item and has the tournament category list', () => {
    expect(moduleForLabel('Tournament Management')?.key).toBe('tournaments');
    expect(t.categoryTable).toBe('tournament_categories');
    expect(t.categoryOrderColumn).toBe(null);
  });
});
