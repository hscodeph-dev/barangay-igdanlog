import { describe, expect, it } from 'vitest';
import { formatPhtDateTime } from '@/lib/pht-format';
import { publicNavigation } from '@/constants/public-navigation';
import { SocialIcon } from '@/components/layout/social-icons';

describe('header date and time (Philippine Time)', () => {
  it('matches the reference format', () => {
    // 18:54:33 UTC is 02:54:33 the next day in Manila (UTC+8)
    expect(formatPhtDateTime(new Date('2026-12-13T18:54:33Z'))).toBe('Monday, December 14, 2026 at 02:54:33 AM (PHT)');
  });
  it('always uses Manila time, whatever the computer timezone is', () => {
    expect(formatPhtDateTime(new Date('2026-12-14T06:00:00Z'))).toContain('2:00:00 PM (PHT)');
  });
});

describe('header navigation order', () => {
  it('shows the nine links in the reference order, Home first', () => {
    expect(publicNavigation.map((n) => n.label)).toEqual([
      'Home', 'About', 'News & Announcements', 'Services', 'Projects & Programs', 'SK Corner', 'Events', 'Gallery', 'Contact',
    ]);
  });
});

describe('header social icons', () => {
  it('draws Facebook, YouTube and Instagram, and nothing for unknown platforms', () => {
    expect(SocialIcon({ platform: 'facebook' })).not.toBeNull();
    expect(SocialIcon({ platform: 'youtube' })).not.toBeNull();
    expect(SocialIcon({ platform: 'instagram' })).not.toBeNull();
    expect(SocialIcon({ platform: 'myspace' })).toBeNull();
  });
});
