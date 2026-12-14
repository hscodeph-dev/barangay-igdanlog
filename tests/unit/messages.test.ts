import { describe, expect, it } from 'vitest';
import { classifyError, errorTexts, noticeTexts } from '@/lib/cms/messages';
import { cmsModules, getModule, moduleForLabel, plannedPhases } from '@/lib/cms/registry';
import { escapeLike, parsePage } from '@/lib/cms/data';

describe('classifyError', () => {
  it.each([
    ['Self-approval is not allowed. A different reviewer...', 'self'],
    ['Not authorized', 'notauth'],
    ['Only draft or rejected content can be edited.', 'locked'],
    ['A rejection reason is required', 'reason'],
    ['Only approved content can be published', 'status'],
    ['Record not found', 'missing'],
    ['new row violates check constraint "x"', 'invalid'],
    ['Could not find the function public.cms_save in the schema cache', 'setup'],
    ['something unexpected', 'failed'],
  ])('maps %s to %s', (msg, code) => {
    expect(classifyError(msg)).toBe(code);
  });
  it('never returns raw database text to the user', () => {
    for (const code of Object.keys(errorTexts)) expect(errorTexts[code]).not.toMatch(/violates|relation|function public/);
  });
});

describe('module registry', () => {
  it('only resolves known module keys (no table name injection)', () => {
    expect(getModule('announcements')?.table).toBe('announcements');
    expect(getModule('profiles')).toBeUndefined();
    expect(getModule('announcements; drop table news')).toBeUndefined();
    expect(getModule('__proto__')).toBeUndefined();
  });
  it('maps sidebar labels to modules', () => {
    expect(moduleForLabel('News & Updates')?.key).toBe('news');
    expect(moduleForLabel('Officials')?.key).toBe('officials');
  });
  it('every module has a title field and a valid public link builder', () => {
    for (const m of Object.values(cmsModules)) {
      expect(m.fields.some((f) => f.name === 'title')).toBe(true);
      expect(m.publicHref('slug-1').startsWith('/')).toBe(true);
    }
  });
  it('every planned section names a phase', () => {
    for (const phase of Object.values(plannedPhases)) expect(phase).toMatch(/^16\.2\.\d+( \(part 2\))?$/);
  });
});

describe('query helpers', () => {
  it('escapes LIKE wildcards and drops filter syntax', () => {
    expect(escapeLike('50%_off')).toBe('50\\%\\_off');
    expect(escapeLike('a,b(c)"d"*')).toBe('a b c d');
    expect(escapeLike('x'.repeat(200)).length).toBe(80);
  });
  it('clamps page numbers', () => {
    expect(parsePage('3')).toBe(3);
    expect(parsePage('-4')).toBe(1);
    expect(parsePage('abc')).toBe(1);
    expect(parsePage('99999')).toBe(1);
  });
  it('has notice texts for every action code', () => {
    for (const k of ['submitted', 'approved', 'published', 'rejected', 'reverted', 'archived', 'deleted']) expect(noticeTexts[k]).toBeTruthy();
  });
});
