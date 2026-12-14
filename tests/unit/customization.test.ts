import { describe, expect, it } from 'vitest';
import { classifyError, errorTexts, noticeTexts } from '@/lib/cms/messages';

describe('website customization messages', () => {
  it.each([
    ['Link must be a page on this website, starting with /', 'site'],
    ['Colours must be a six-digit hex value, for example #005C40', 'site'],
    ['Social links must start with https://', 'site'],
    ['Enter a valid contact email address', 'site'],
    ['The menu needs 1 to 12 items', 'site'],
    ['Each menu link can appear only once', 'site'],
  ])('maps "%s" to the site message', (msg, code) => {
    expect(classifyError(msg)).toBe(code);
  });
  it('the site message tells the person what to check', () => {
    expect(errorTexts.site).toMatch(/six-digit hex/);
  });
  it('saves say what happened', () => {
    expect(noticeTexts.nav_saved).toMatch(/live/);
    expect(noticeTexts.appearance_saved).toBeTruthy();
  });
});
