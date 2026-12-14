import { describe, expect, it } from 'vitest';
import { classifyError, errorTexts, noticeTexts } from '@/lib/cms/messages';

describe('website name and tagline messages', () => {
  it('maps the save errors to the invalid message', () => {
    expect(classifyError('Website name must be 2 to 100 characters')).toBe('invalid');
    expect(classifyError('Tagline must be at most 160 characters')).toBe('invalid');
    expect(classifyError('The name and tagline cannot contain < or >')).toBe('invalid');
  });
  it('has a success notice', () => {
    expect(noticeTexts.identity_saved).toMatch(/saved and published/);
    expect(errorTexts.invalid).toBeTruthy();
  });
});
