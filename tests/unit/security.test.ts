import { describe, expect, it } from 'vitest';
import { GET } from '@/app/api/health/route';

describe('security regression (app)', () => {
  it('the health check reveals only a status', async () => {
    const res = GET();
    const body = await res.json();
    expect(body).toEqual({ status: 'ok' });
    expect(res.headers.get('Cache-Control')).toBe('no-store');
  });
});
