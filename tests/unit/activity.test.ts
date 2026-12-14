import { describe, expect, it } from 'vitest';
import { csvCell, toCsv } from '@/lib/activity/csv';
import { parseDayRange } from '@/lib/activity/range';
import { actionLabel, describeDetails } from '@/lib/activity/describe';

describe('CSV export', () => {
  it('quotes cells that contain commas, quotes or line breaks', () => {
    expect(csvCell('Smith, Juan')).toBe('"Smith, Juan"');
    expect(csvCell('He said "hi"')).toBe('"He said ""hi"""');
    expect(csvCell('line\nbreak')).toBe('"line\nbreak"');
  });
  it('neutralises spreadsheet formulas so they cannot run', () => {
    expect(csvCell('=HYPERLINK("http://x")')).toMatch(/^"?'=/);
    expect(csvCell('+1 555')).toMatch(/^'\+/);
    expect(csvCell('@SUM(A1)')).toMatch(/^'@/);
  });
  it('writes a header, CRLF line endings and a byte-order mark', () => {
    const csv = toCsv(['When', 'Action'], [['2026-12-14', 'Approved']]);
    expect(csv.startsWith('\uFEFFWhen,Action\r\n')).toBe(true);
    expect(csv.endsWith('\r\n')).toBe(true);
  });
  it('an empty value is an empty cell', () => {
    expect(csvCell(null)).toBe('');
    expect(csvCell(undefined)).toBe('');
  });
});

describe('date range (Philippine Time, end date included)', () => {
  it('a single day runs from its start to the start of the next day', () => {
    const r = parseDayRange('2026-12-14', '2026-12-14');
    expect(r.from).toBe('2026-12-13T16:00:00.000Z');
    expect(r.to).toBe('2026-12-14T16:00:00.000Z');
  });
  it('includes 23:59:59 on the end date', () => {
    const r = parseDayRange('2026-12-10', '2026-12-14');
    const lastSecond = Date.parse('2026-12-14T23:59:59+08:00');
    expect(lastSecond).toBeLessThan(Date.parse(r.to as string));
    expect(lastSecond).toBeGreaterThanOrEqual(Date.parse(r.from as string));
  });
  it('no dates means no filter', () => {
    expect(parseDayRange(null, null)).toEqual({ from: null, to: null, error: null });
  });
  it('refuses an end date before the start date, and impossible dates', () => {
    expect(parseDayRange('2026-12-15', '2026-12-10').error).toMatch(/not be before/);
    expect(parseDayRange('2026-02-30', null).error).toMatch(/start date/);
    expect(parseDayRange('not-a-date', null).error).toMatch(/start date/);
  });
});

describe('log descriptions', () => {
  it('labels known actions and tidies unknown ones', () => {
    expect(actionLabel('account.approved')).toBe('Account approved');
    expect(actionLabel('custom.thing_here')).toBe('Custom thing here');
  });
  it('describes details without exposing personal fields', () => {
    expect(describeDetails({ to: 'barangay_admin' })).toBe('to barangay_admin');
    expect(describeDetails({ count: 2 })).toBe('2 items');
    expect(describeDetails({ email: 'x@y.z' })).toBe('');
  });
});
