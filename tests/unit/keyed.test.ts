import { describe, expect, it } from 'vitest';
import { simpleRowActions, type CmsCaps } from '@/lib/cms/workflow';
import { cmsKeyedModules, getModule, moduleForLabel } from '@/lib/cms/registry';

const WEB: CmsCaps = { draft: true, approve: true, publish: true };
const NONE: CmsCaps = { draft: false, approve: false, publish: false };

describe('simpleRowActions (website management flow)', () => {
  it('offers publish to drafts and archived items', () => {
    expect(simpleRowActions('draft', WEB)).toContain('publish');
    expect(simpleRowActions('archived', WEB)).toContain('publish');
    expect(simpleRowActions('published', WEB)).not.toContain('publish');
  });
  it('offers return-to-draft to anything not already a draft', () => {
    expect(simpleRowActions('draft', WEB)).not.toContain('revert');
    expect(simpleRowActions('published', WEB)).toContain('revert');
    expect(simpleRowActions('archived', WEB)).toContain('revert');
  });
  it('offers archive to anything not already archived', () => {
    expect(simpleRowActions('draft', WEB)).toContain('archive');
    expect(simpleRowActions('archived', WEB)).not.toContain('archive');
  });
  it('offers nothing without the approve capability', () => {
    expect(simpleRowActions('draft', NONE)).toEqual([]);
  });
  it('never offers review-only actions', () => {
    for (const s of ['draft', 'published', 'archived'] as const) {
      const acts = simpleRowActions(s, WEB);
      expect(acts).not.toContain('submit');
      expect(acts).not.toContain('approve');
      expect(acts).not.toContain('reject');
    }
  });
});

describe('keyed module configuration', () => {
  it('homepage and Barangay Information are keyed, with fixed section lists', () => {
    // The hero, welcome message and introduction are edited on /admin/cms/homepage, so the generic list has 2 sections.
    const keys = cmsKeyedModules.homepage_sections.keyed?.sections.map((s) => s.key) ?? [];
    expect(keys).toHaveLength(2);
    expect(keys).toEqual(expect.arrayContaining(['statistics', 'emergency']));
    for (const k of ['announcements', 'news', 'events', 'tournaments', 'projects', 'programs', 'gallery']) {
      expect(keys).not.toContain(k);
    }
    expect(keys).not.toContain('hero');
    expect(keys).not.toContain('welcome');
    expect(keys).not.toContain('introduction');
    expect(cmsKeyedModules.barangay_information.keyed?.sections.map((s) => s.key)).toEqual(['overview', 'history', 'mission', 'vision', 'values', 'location']);
  });
  it('the homepage uses the simple flow and the Barangay information uses review', () => {
    expect(cmsKeyedModules.homepage_sections.keyed?.flow).toBe('simple');
    expect(cmsKeyedModules.barangay_information.keyed?.flow).toBe('review');
  });
  it('every section key in the form is one of the allowed keys', () => {
    for (const m of Object.values(cmsKeyedModules)) {
      const field = m.fields.find((f) => f.name === 'section_key');
      expect(field?.options?.map((o) => o.value).sort()).toEqual(m.keyed!.sections.map((s) => s.key).sort());
    }
  });
  it('getModule finds keyed modules and refuses unknown names', () => {
    expect(getModule('homepage_sections')?.table).toBe('homepage_sections');
    expect(getModule('barangay_information')?.keyed).toBeDefined();
    expect(getModule('profiles')).toBeUndefined();
  });
  it('the sidebar labels open the keyed modules', () => {
    expect(moduleForLabel('Home Page')?.key).toBe('homepage_sections');
    expect(moduleForLabel('Barangay Information')?.key).toBe('barangay_information');
  });
});
