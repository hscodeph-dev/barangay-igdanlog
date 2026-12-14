import { describe, expect, it } from 'vitest';
import { parseForm, type FormSource } from '@/lib/cms/forms';
import { cmsContactModules, getModule, moduleForLabel, SINGLETON_ID } from '@/lib/cms/registry';
import { classifyError } from '@/lib/cms/messages';

const src = (o: Record<string, string>): FormSource => ({ get: (n: string) => (n in o ? o[n] : null) });
const info = cmsContactModules.contact_information;
const base = { phone: '(02) 8123-4567', email: 'hall@example.test', address: 'Barangay Hall', office_hours: 'Mon to Fri', map_url: '', hall_image_path: '' };

describe('contact information', () => {
  it('accepts a Google Maps link and a valid email', () => {
    const r = parseForm(info.fields, src({ ...base, map_url: 'https://www.google.com/maps/place/Igdanlog' }), info.crossCheck);
    expect(r.ok).toBe(true);
  });
  it('refuses a link to another website', () => {
    const r = parseForm(info.fields, src({ ...base, map_url: 'https://evil.example/maps' }), info.crossCheck);
    expect(r.ok).toBe(false);
  });
  it('refuses an invalid email address', () => {
    const r = parseForm(info.fields, src({ ...base, email: 'not-an-email' }), info.crossCheck);
    expect(r.ok).toBe(false);
  });
  it('is a single record (fixed id) in the simple workflow, reachable from the sidebar', () => {
    expect(info.special).toBe('singleton');
    expect(info.flow).toBe('simple');
    expect(SINGLETON_ID).toBe('00000000-0000-0000-0000-000000000001');
    expect(moduleForLabel('Contact Information')?.key).toBe('contact_information');
  });
});

describe('FAQs, hotlines and inquiries', () => {
  it('a hotline needs a name and a phone number', () => {
    const m = getModule('emergency_contacts')!;
    expect(parseForm(m.fields, src({ name: 'Fire', phone: '', description: '', display_order: '' })).ok).toBe(false);
    expect(parseForm(m.fields, src({ name: 'Fire', phone: '160', description: '', display_order: '' })).ok).toBe(true);
  });
  it('FAQ list is titled by the question', () => {
    expect(getModule('faqs')?.list?.titleColumn).toBe('question');
  });
  it('the inquiry screen is a special screen, reachable from its sidebar item', () => {
    expect(cmsContactModules.contact_inquiries.special).toBe('inquiries');
    expect(moduleForLabel('Contact Inquiries')?.key).toBe('contact_inquiries');
  });
  it('inquiry errors give a friendly text, never a database message', () => {
    expect(classifyError('Only archived inquiries can be deleted')).toBe('invalid');
    expect(classifyError('Invalid status')).toBe('invalid');
    expect(classifyError('Not authorized')).toBe('notauth');
  });
});
