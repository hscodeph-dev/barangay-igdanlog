import { describe, expect, it } from 'vitest';
import { cmsGenericModules, cmsKeyedModules, cmsModules, getModule, listConfigOf, moduleForLabel } from '@/lib/cms/registry';
import { parseForm, type FormSource } from '@/lib/cms/forms';
import { classifyError } from '@/lib/cms/messages';

const src = (o: Record<string, string>): FormSource => ({ get: (n: string) => (n in o ? o[n] : null) });

describe('generic module list settings', () => {
  it('every generic module title column is one of its own fields', () => {
    for (const m of Object.values(cmsGenericModules)) {
      const cfg = listConfigOf(m);
      expect(m.fields.map((f) => f.name)).toContain(cfg.titleColumn);
    }
  });
  it('a badge column is one of the module fields and has labels for each value', () => {
    const officials = cmsGenericModules.officials;
    expect(listConfigOf(officials).badge?.labels).toEqual({ barangay: 'Barangay', sk: 'SK' });
    expect(officials.fields.map((f) => f.name)).toContain('group_name');
  });
  it('the homepage list is a simple-flow module; the others use review', () => {
    expect(cmsGenericModules.homepage_items.flow).toBe('simple');
    expect(cmsGenericModules.officials.flow).toBe('review');
    expect(cmsGenericModules.facilities.flow).toBe('review');
  });
  it('legacy modules keep the full default list settings', () => {
    expect(listConfigOf(cmsModules.announcements)).toMatchObject({ titleColumn: 'title', hasSlug: true, hasOwner: true });
  });
  it('the generic modules are reachable by key and by sidebar label', () => {
    expect(getModule('officials')?.key).toBe('officials');
    expect(getModule('population_statistics')?.key).toBe('population_statistics');
    expect(moduleForLabel('SK Officials')?.key).toBe('officials');
    expect(moduleForLabel('Achievements')?.key).toBe('achievements');
    expect(moduleForLabel('Homepage Lists')?.key).toBe('homepage_items');
    expect(getModule('profiles')).toBeUndefined();
  });
  it('the homepage keyed sections and generic lists do not overlap', () => {
    expect(Object.keys(cmsKeyedModules).filter((k) => k in cmsGenericModules)).toEqual([]);
  });
});

describe('officials cross-check (group and term dates)', () => {
  const official = (o: Record<string, string>) => {
    const r = parseForm(getModule('officials')!.fields, src({ full_name: 'Test Person', position: 'SK Councilor', group_name: 'barangay', public_contact: '', photo_path: '', term_start: '', term_end: '', display_order: '0', ...o }), getModule('officials')!.crossCheck);
    return r.ok ? {} : r.errors;
  };
  it('refuses an SK position for a barangay official', () => {
    expect(official({ group_name: 'barangay', position: 'SK Councilor' }).position).toBeTruthy();
  });
  it('accepts a matching position', () => {
    expect(official({ group_name: 'sk', position: 'SK Chairperson' })).toEqual({});
  });
  it('refuses a malformed term date and an end before the start', () => {
    expect(official({ group_name: 'barangay', position: 'Barangay Councilor', term_start: '07/01/2026' }).term_start).toBeTruthy();
    expect(official({ group_name: 'barangay', position: 'Barangay Councilor', term_start: '2026-07-01', term_end: '2025-01-01' }).term_end).toBeTruthy();
  });
});

describe('homepage item form rules', () => {
  const fields = getModule('homepage_items')!.fields;
  const base = { section_key: 'projects', title: 'Road', summary: '', category: '', image_path: '', destination_href: '', event_date: '', venue: '', status_label: '', metric_value: '', metric_label: '', progress_percent: '', display_order: '' };
  it('a blank progress stays empty (null), not 0', () => {
    const r = parseForm(fields, src(base), getModule('homepage_items')!.crossCheck);
    expect(r.ok && r.data.progress_percent).toBe(null);
  });
  it('a progress value is kept as a number', () => {
    const r = parseForm(fields, src({ ...base, progress_percent: '70' }), getModule('homepage_items')!.crossCheck);
    expect(r.ok && r.data.progress_percent).toBe(70);
  });
  it('refuses a link to another website', () => {
    const r = parseForm(fields, src({ ...base, destination_href: 'https://example.com' }), getModule('homepage_items')!.crossCheck);
    expect(r.ok).toBe(false);
  });
  it('accepts a link to a page on this website', () => {
    const r = parseForm(fields, src({ ...base, destination_href: '/news' }), getModule('homepage_items')!.crossCheck);
    expect(r.ok).toBe(true);
  });
});

describe('new error messages', () => {
  it('maps duplicate keys, committee group changes and out-of-range dates', () => {
    expect(classifyError('duplicate key value violates unique constraint "x"')).toBe('duplicate');
    expect(classifyError('The group of an official cannot be changed')).toBe('invalid');
    expect(classifyError('date/time field value out of range: "15/03/2026"')).toBe('invalid');
  });
});
