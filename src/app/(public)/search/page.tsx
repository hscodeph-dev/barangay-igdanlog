import '@/styles/public-header.css';
import Link from 'next/link';
import { createClient } from '@supabase/supabase-js';

// Search the published website: news, events, services and projects (visitors see only published items).
type Hit = { title: string; href: string; kind: string };
type Params = { q?: string | string[] };

// Remove characters that have a special meaning in a search pattern.
function clean(raw: string): string {
  return raw.replace(/[%_,()\\]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80);
}

async function search(q: string): Promise<{ hits: Hit[]; failed: boolean }> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return { hits: [], failed: true };
  const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const pattern = `%${q}%`;
  const [news, events, services, projects] = await Promise.all([
    db.from('news').select('title,slug').eq('publication_status', 'published').ilike('title', pattern).limit(10),
    db.from('events').select('title,slug').eq('publication_status', 'published').ilike('title', pattern).limit(10),
    db.from('services').select('title,slug').eq('publication_status', 'published').ilike('title', pattern).limit(10),
    db.from('projects').select('title,slug').eq('publication_status', 'published').ilike('title', pattern).limit(10),
  ]);
  if (news.error || events.error || services.error || projects.error) return { hits: [], failed: true };
  const rows = (data: unknown) => (data ?? []) as { title: string; slug: string }[];
  const hits: Hit[] = [
    ...rows(news.data).map((r) => ({ title: r.title, href: `/news/${r.slug}`, kind: 'News' })),
    ...rows(events.data).map((r) => ({ title: r.title, href: `/events/${r.slug}`, kind: 'Event' })),
    ...rows(services.data).map((r) => ({ title: r.title, href: `/services/${r.slug}`, kind: 'Service' })),
    ...rows(projects.data).map((r) => ({ title: r.title, href: `/projects/${r.slug}`, kind: 'Project' })),
  ];
  return { hits, failed: false };
}

export default async function SearchPage({ searchParams }: { searchParams: Promise<Params> }) {
  const sp = await searchParams;
  const raw = Array.isArray(sp.q) ? sp.q[0] ?? '' : sp.q ?? '';
  const q = clean(raw);
  const result = q.length >= 2 ? await search(q) : { hits: [] as Hit[], failed: false };

  return (
    <main className="phdr-results">
      <h1>Search</h1>
      <form action="/search" method="get" role="search" className="phdr-results-form">
        <label htmlFor="sq" className="cm-sr">Search the site</label>
        <input id="sq" name="q" type="search" defaultValue={q} minLength={2} maxLength={80} placeholder="Search the site..." />
        <button type="submit">Search</button>
      </form>
      {q.length < 2 ? <p>Type at least two letters to search.</p> : result.failed ? (
        <p role="status">Search is not available right now. Please try again later.</p>
      ) : result.hits.length === 0 ? (
        <p>No published results for &ldquo;{q}&rdquo;.</p>
      ) : (
        <ul className="phdr-results-list">
          {result.hits.map((h) => (
            <li key={h.href}><span>{h.kind}</span><Link href={h.href}>{h.title}</Link></li>
          ))}
        </ul>
      )}
    </main>
  );
}
