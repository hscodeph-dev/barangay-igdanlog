import { NextResponse, type NextRequest } from 'next/server';

// Serves uploaded PUBLIC files (photos and PDF documents) from Supabase Storage under /media/...
// Only the two public buckets are reachable. Private documents are never served from here.
const PUBLIC_BUCKETS = new Set(['public-images', 'public-documents']);
const SAFE_NAME = /^[0-9]{4}\/[0-9]{2}\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|jpeg|png|webp|pdf)$/;

export async function GET(_req: NextRequest, ctx: { params: Promise<{ bucket: string; path: string[] }> }) {
  const { bucket, path } = await ctx.params;
  const name = path.join('/');
  if (!PUBLIC_BUCKETS.has(bucket) || !SAFE_NAME.test(name)) {
    return new NextResponse('Not found', { status: 404 });
  }
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!base) return new NextResponse('Not available', { status: 503 });

  const upstream = await fetch(`${base}/storage/v1/object/public/${bucket}/${name}`, { cache: 'force-cache' });
  if (!upstream.ok || !upstream.body) return new NextResponse('Not found', { status: 404 });

  const type = upstream.headers.get('content-type') ?? 'application/octet-stream';
  const headers: Record<string, string> = {
    'Content-Type': type,
    'Cache-Control': 'public, max-age=3600, s-maxage=86400',
    'X-Content-Type-Options': 'nosniff',
  };
  // Images cannot run scripts when sandboxed. PDFs are not sandboxed, so the browser viewer still works.
  if (type.startsWith('image/')) headers['Content-Security-Policy'] = "default-src 'none'; sandbox";
  return new NextResponse(upstream.body, { headers });
}
