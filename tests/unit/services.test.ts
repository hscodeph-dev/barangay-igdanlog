import { describe, expect, it } from 'vitest';
import { parseForm, toFormValue, type FormSource } from '@/lib/cms/forms';
import { cmsCatalogModules, cmsServiceModules, getModule, listConfigOf, moduleForLabel } from '@/lib/cms/registry';

const src = (o: Record<string, string>): FormSource => ({ get: (n: string) => (n in o ? o[n] : null) });
const services = cmsServiceModules.services;
const steps = services.fields.find((f) => f.name === 'procedure_steps')!;

describe('procedure steps ("lines" field)', () => {
  it('turns one line per step into an ordered list, dropping blank lines', () => {
    const r = parseForm([steps], src({ procedure_steps: '  Go to the Hall \n\nFill the form\r\nPay the fee  ' }));
    expect(r.ok && r.data.procedure_steps).toEqual(['Go to the Hall', 'Fill the form', 'Pay the fee']);
  });
  it('an empty field becomes an empty list, not text', () => {
    const r = parseForm([steps], src({ procedure_steps: '' }));
    expect(r.ok && r.data.procedure_steps).toEqual([]);
  });
  it('refuses more than 30 steps', () => {
    const many = Array.from({ length: 31 }, (_, i) => `Step ${i}`).join('\n');
    const r = parseForm([steps], src({ procedure_steps: many }));
    expect(r.ok).toBe(false);
  });
  it('refuses a step longer than 300 characters', () => {
    const r = parseForm([steps], src({ procedure_steps: 'x'.repeat(301) }));
    expect(r.ok).toBe(false);
  });
  it('shows a stored list back as one step per line', () => {
    expect(toFormValue(steps, ['One', 'Two'])).toBe('One\nTwo');
    expect(toFormValue(steps, null)).toBe('');
  });
});

describe('services module', () => {
  it('is reachable from the Services sidebar item and uses the review flow', () => {
    expect(moduleForLabel('Services')?.key).toBe('services');
    expect(services.flow).toBe('review');
    expect(getModule('services')?.table).toBe('services');
  });
  it('uses the full default list settings (it has slug, category, owner and review columns)', () => {
    expect(listConfigOf(services).hasSlug).toBe(true);
  });
  it('its category comes from the service categories', () => {
    expect(services.categoryTable).toBe('service_categories');
  });
});

describe('category screens', () => {
  it('there is one catalog screen per content category and each is catalog-shaped', () => {
    expect(Object.keys(cmsCatalogModules).sort()).toEqual(['announcement_categories', 'event_categories', 'gallery_categories', 'news_categories', 'program_categories', 'service_categories', 'tournament_categories']);
    for (const m of Object.values(cmsCatalogModules)) {
      expect(listConfigOf(m).catalog).toBe(true);
      const names = m.fields.map((f) => f.name);
      expect(names[0]).toBe('name');
      // tournament categories have no display order column in the database
      expect(names.includes('display_order')).toBe(m.key !== 'tournament_categories');
    }
  });
  it('each category screen is reachable from its sidebar label', () => {
    expect(moduleForLabel('News Categories')?.key).toBe('news_categories');
    expect(moduleForLabel('Service Categories')?.key).toBe('service_categories');
  });
});
