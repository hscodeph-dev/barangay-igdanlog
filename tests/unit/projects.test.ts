import { describe, expect, it } from 'vitest';
import { parseForm, type FormSource } from '@/lib/cms/forms';
import { cmsCatalogModules, cmsProjectModules, getModule, listConfigOf, moduleForLabel } from '@/lib/cms/registry';

const src = (o: Record<string, string>): FormSource => ({ get: (n: string) => (n in o ? o[n] : null) });
const projects = cmsProjectModules.projects;
const base = { title: 'Road', summary: '', description: '', location: '', status: 'ongoing', progress_percent: '40', start_date: '', target_completion_date: '', funding_details: '', image_path: '', featured: 'on', display_order: '' };

describe('projects module', () => {
  it('its status choices are exactly the five the database allows', () => {
    const status = projects.fields.find((f) => f.name === 'status')!;
    expect(status.options!.map((o) => o.value).sort()).toEqual(['cancelled', 'completed', 'on_hold', 'ongoing', 'planned']);
  });
  it('shows the project status as the badge and has no category column', () => {
    expect(listConfigOf(projects).badge?.column).toBe('status');
    expect(listConfigOf(projects).hasCategory).toBe(false);
  });
  it('progress is required and kept between 0 and 100', () => {
    expect(parseForm(projects.fields, src({ ...base, progress_percent: '40' }), projects.crossCheck).ok).toBe(true);
    expect(parseForm(projects.fields, src({ ...base, progress_percent: '101' }), projects.crossCheck).ok).toBe(false);
    expect(parseForm(projects.fields, src({ ...base, progress_percent: '' }), projects.crossCheck).ok).toBe(false);
  });
  it('refuses a target completion before the start date, and a malformed date', () => {
    const early = parseForm(projects.fields, src({ ...base, start_date: '2026-05-01', target_completion_date: '2026-01-01' }), projects.crossCheck);
    expect(early.ok).toBe(false);
    const bad = parseForm(projects.fields, src({ ...base, start_date: '10/01/2026' }), projects.crossCheck);
    expect(bad.ok).toBe(false);
  });
  it('a blank date is stored as no value', () => {
    const r = parseForm(projects.fields, src(base), projects.crossCheck);
    expect(r.ok && r.data.start_date).toBe(null);
  });
  it('is reachable from the Projects sidebar item', () => {
    expect(moduleForLabel('Projects')?.key).toBe('projects');
    expect(getModule('programs')?.table).toBe('programs');
    expect(moduleForLabel('Programs')?.key).toBe('programs');
  });
});

describe('program and event categories', () => {
  it('have their own category screens, reachable from the sidebar', () => {
    expect(cmsCatalogModules.program_categories.table).toBe('program_categories');
    expect(cmsCatalogModules.event_categories.table).toBe('event_categories');
    expect(moduleForLabel('Program Categories')?.key).toBe('program_categories');
    expect(moduleForLabel('Event Categories')?.key).toBe('event_categories');
    expect(listConfigOf(cmsCatalogModules.event_categories).catalog).toBe(true);
  });
});
