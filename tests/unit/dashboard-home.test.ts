import { describe, expect, it } from 'vitest';
import { greeting } from '@/lib/dashboard-home';

// Manila time is UTC+8. 02:00 UTC is 10:00 in Manila.
describe('dashboard greeting (Philippine time)', () => {
  it('morning before noon Manila time', () => {
    expect(greeting(new Date('2026-12-02T02:00:00Z'))).toBe('Good morning');
  });
  it('afternoon from noon to 6 PM', () => {
    expect(greeting(new Date('2026-12-02T06:00:00Z'))).toBe('Good afternoon');
  });
  it('evening from 6 PM', () => {
    expect(greeting(new Date('2026-12-02T10:30:00Z'))).toBe('Good evening');
  });
});
