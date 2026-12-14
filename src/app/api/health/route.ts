import { NextResponse } from 'next/server';

// Public health check. Returns only a status: no version, phase or configuration details.
export function GET() {
  return NextResponse.json({ status: 'ok' }, { headers: { 'Cache-Control': 'no-store' } });
}
