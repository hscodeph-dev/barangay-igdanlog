import { describe, expect, it } from 'vitest';
import { manilaLocalToIso, isoToManilaLocal, parseForm, isUuid } from '@/lib/cms/forms';
import type { FieldDef } from '@/lib/cms/registry';

const src = (obj: Record<string, string>) => ({ get: (n: string) => (n in obj ? obj[n] : null) });

describe('Philippine time conversion', () => {
  it('converts a typed local time to an ISO value with +08:00', () => {
    expect(manilaLocalToIso('2026-12-20T09:30')).toBe('2026-12-20T09:30:00+08:00');
  });
  it('rejects impossible dates', () => {
    expect(manilaLocalToIso('2026-02-30T09:30')).toBeNull();
    expect(manilaLocalToIso('2026-12-20 09:30')).toBeNull();
    expect(manilaLocalToIso('')).toBeNull();
  });
  it('round-trips back to a form value in Philippine time', () => {
    expect(isoToManilaLocal('2026-12-20T01:30:00Z')).toBe('2026-12-20T09:30');
    expect(isoToManilaLocal('garbage')).toBe('');
  });
});

describe('isUuid', () => {
  it('accepts only canonical UUIDs', () => {
    expect(isUuid('a0000000-0000-0000-0000-000000000001')).toBe(true);
    expect(isUuid('a0000000-0000-0000-0000-00000000000g')).toBe(false);
    expect(isUuid("x'; drop table news; --")).toBe(false);
  });
});

const fields: FieldDef[] = [
  { name: 'title', label: 'Title', type: 'text', required: true, max: 10 },
  { name: 'body', label: 'Body', type: 'textarea', max: 50 },
  { name: 'kind', label: 'Type', type: 'select', required: true, options: [{ value: 'event', label: 'Event' }] },
  { name: 'starts_at', label: 'Starts', type: 'datetime', required: true },
  { name: 'ends_at', label: 'Ends', type: 'datetime' },
  { name: 'location', label: 'Venue', type: 'text', nullable: true, max: 20 },
  { name: 'progress_percent', label: 'Progress', type: 'number', min: 0, max: 100 },
  { name: 'is_pinned', label: 'Pinned', type: 'checkbox' },
];
const good = { title: 'Fun run', body: 'Bring water', kind: 'event', starts_at: '2026-12-20T09:30', ends_at: '', location: '', progress_percent: '40', is_pinned: 'on' };

describe('parseForm', () => {
  it('builds a clean payload from valid input', () => {
    const r = parseForm(fields, src(good));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.data).toMatchObject({ title: 'Fun run', kind: 'event', starts_at: '2026-12-20T09:30:00+08:00', ends_at: null, location: null, progress_percent: 40, is_pinned: true });
  });
  it('reports required, length, choice, date and number errors together', () => {
    const r = parseForm(fields, src({ ...good, title: '', kind: 'bogus', starts_at: 'nope', progress_percent: '150' }));
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(Object.keys(r.errors).sort()).toEqual(['kind', 'progress_percent', 'starts_at', 'title'].sort());
  });
  it('rejects text longer than the limit', () => {
    const r = parseForm(fields, src({ ...good, title: 'x'.repeat(11) }));
    expect(r.ok).toBe(false);
  });
  it('rejects non-numeric progress', () => {
    const r = parseForm(fields, src({ ...good, progress_percent: '4.5' }));
    expect(r.ok).toBe(false);
  });
  it('strips NUL bytes and collapses line breaks in single-line fields', () => {
    const r = parseForm(fields, src({ ...good, title: 'Fun\u0000\nrun' }));
    expect(r.ok && r.data.title).toBe('Fun run');
  });
  it('keeps line breaks in multi-line fields', () => {
    const r = parseForm(fields, src({ ...good, body: 'line one\r\nline two' }));
    expect(r.ok && r.data.body).toBe('line one\nline two');
  });
  it('runs the cross check (end before start)', () => {
    const r = parseForm(fields, src({ ...good, ends_at: '2026-12-19T09:30' }), (d): Record<string, string> =>
      Date.parse(String(d.ends_at)) < Date.parse(String(d.starts_at)) ? { ends_at: 'bad' } : {},
    );
    expect(r.ok).toBe(false);
  });
});
