import '@/styles/dashboards.css';
import '@/styles/cms-module.css';
import '@/styles/homepage.css';
import '@/styles/hero-banner.css';
import '@/styles/homepage-cms.css';
import Link from 'next/link';
import { requireApprovedUser } from '@/lib/auth/guard';
import { getDashboardData } from '@/lib/dashboard-data';
import { DashboardShell } from '@/components/dashboards/dashboard-shell';
import { HeroEditor, type HeroRevision } from '@/components/cms/hero-editor';
import { TextSectionEditor } from '@/components/cms/text-section-editor';
import { QuickAccessEditor } from '@/components/cms/quick-access-editor';
import { ListPanel } from '@/app/admin/cms/homepage/list-panel';
import { isListKey, LIST_LABEL, LIST_SECTIONS, type ListKey } from '@/lib/homepage-lists';
import { HERO_DEFAULTS, normalizeHero, validateHeroContent } from '@/lib/homepage-hero';
import { validateQuickContent } from '@/lib/homepage-quick';
import {
  normalizeQuickContent,
  QUICK_DEFAULT_CARDS,
} from '@/lib/homepage-quick';
import {
  normalizeText,
  publishedToText,
  validateTextContent,
  type TextSectionKey,
} from '@/lib/homepage-text';

type Guard = Awaited<ReturnType<typeof requireApprovedUser>>;
type Key = 'hero' | 'quick_access' | TextSectionKey | ListKey;

const NAV: { key: Key; label: string }[] = [
  { key: 'hero', label: 'Hero banner' },
  { key: 'welcome', label: 'Welcome message' },
  { key: 'introduction', label: 'Barangay introduction' },
  { key: 'quick_access', label: 'Quick access links' },
  ...LIST_SECTIONS.map((k) => ({ key: k as Key, label: LIST_LABEL[k] })),
];

// Every homepage section is now managed on this screen.
const LATER: string[] = [];

function parseSection(value: string | undefined): Key {
  return value === 'welcome' || value === 'introduction' || value === 'quick_access' || isListKey(value) ? value : 'hero';
}

async function HeroPanel({ client }: { client: Guard['client'] }) {
  const [draftRes, publishedRes, revisionRes] = await Promise.all([
    client.from('homepage_hero_drafts').select('content,updated_at').eq('section_key', 'hero').maybeSingle(),
    client.from('homepage_sections').select('title,subtitle,body,image_path,settings').eq('section_key', 'hero').maybeSingle(),
    client.from('homepage_revisions').select('id,content,published_at').eq('section_key', 'hero').order('published_at', { ascending: false }).limit(10),
  ]);

  // The published row may be empty before the first publish. Show the public defaults so the editor is not blank.
  const publishedNormal = normalizeHero(publishedRes.data);
  const published = {
    ...publishedNormal,
    title: publishedNormal.title || HERO_DEFAULTS.title,
    body: publishedNormal.body || HERO_DEFAULTS.body,
  };
  const draft = draftRes.data ? normalizeHero(draftRes.data.content) : null;
  const revisions: HeroRevision[] = (revisionRes.data ?? []).map((r) => ({
    id: r.id,
    title: normalizeHero(r.content).title,
    published_at: r.published_at,
    restorable: validateHeroContent(r.content).ok,
  }));
  const key = `hero|${draftRes.data?.updated_at ?? 'none'}|${revisions[0]?.id ?? 'none'}`;

  return (
    <HeroEditor
      key={key}
      initialDraft={draft}
      published={published}
      hasDraft={Boolean(draft)}
      revisions={revisions}
      supabaseUrl={process.env.NEXT_PUBLIC_SUPABASE_URL ?? ''}
    />
  );
}

async function TextPanel({ client, section }: { client: Guard['client']; section: TextSectionKey }) {
  const [draftRes, publishedRes, revisionRes] = await Promise.all([
    client.from('homepage_text_drafts').select('content,updated_at').eq('section_key', section).maybeSingle(),
    client.from('homepage_sections').select('title,body,enabled,settings').eq('section_key', section).maybeSingle(),
    client.from('homepage_text_revisions').select('id,content,published_at').eq('section_key', section).order('published_at', { ascending: false }).limit(10),
  ]);

  const published = publishedToText(publishedRes.data);
  const draft = draftRes.data ? normalizeText(draftRes.data.content) : null;
  const revisions: HeroRevision[] = (revisionRes.data ?? []).map((r) => ({
    id: r.id,
    title: normalizeText(r.content).title,
    published_at: r.published_at,
    restorable: validateTextContent(r.content).ok,
  }));
  const key = `${section}|${draftRes.data?.updated_at ?? 'none'}|${revisions[0]?.id ?? 'none'}`;

  return (
    <TextSectionEditor
      key={key}
      section={section}
      initialDraft={draft}
      published={published}
      hasDraft={Boolean(draft)}
      revisions={revisions}
    />
  );
}

async function QuickPanel({ client }: { client: Guard['client'] }) {
  const [draftRes, publishedRes, revisionRes] = await Promise.all([
    client.from('homepage_quick_access_drafts').select('content,updated_at').eq('section_key', 'quick_access').maybeSingle(),
    client.from('homepage_sections').select('enabled,settings').eq('section_key', 'quick_access').maybeSingle(),
    client.from('homepage_quick_access_revisions').select('id,content,published_at').eq('section_key', 'quick_access').order('published_at', { ascending: false }).limit(10),
  ]);

  const publishedRow = publishedRes.data;
  // Before the first publish, the editor starts from the approved seven cards so nothing is blank.
  const published = publishedRow
    ? normalizeQuickContent((publishedRow.settings as { cards?: unknown } | null)?.cards, (publishedRow.settings as { visible?: unknown } | null)?.visible)
    : { visible: true, cards: QUICK_DEFAULT_CARDS.map((c) => ({ ...c })) };
  const draft = draftRes.data ? normalizeQuickContent((draftRes.data.content as { cards?: unknown }).cards, (draftRes.data.content as { visible?: unknown }).visible) : null;
  const revisions: HeroRevision[] = (revisionRes.data ?? []).map((r) => {
    const c = r.content as { cards?: unknown; visible?: unknown };
    return {
      id: r.id,
      title: '',
      published_at: r.published_at,
      restorable: validateQuickContent({ visible: c.visible, cards: c.cards }).ok,
    };
  });
  const key = `quick|${draftRes.data?.updated_at ?? 'none'}|${revisions[0]?.id ?? 'none'}`;

  return <QuickAccessEditor key={key} initialDraft={draft} published={published} hasDraft={Boolean(draft)} supabaseUrl={process.env.NEXT_PUBLIC_SUPABASE_URL ?? ''} revisions={revisions} />;
}

export default async function Page({ searchParams }: { searchParams: Promise<{ section?: string | string[] }> }) {
  const sp = await searchParams;
  const current = parseSection(typeof sp.section === 'string' ? sp.section : undefined);
  const { client, user } = await requireApprovedUser(['super_admin']);
  const data = await getDashboardData(user.id, 'super_admin');

  return (
    <DashboardShell role="super_admin" email={user.email || 'Authorized user'} data={data} activeSlug="homepage-cms">
      <div className="d15-greeting">
        <div>
          <h1>Home Page</h1>
          <p>Edit the homepage sections. Changes are saved as a draft and go live only when you publish them.</p>
        </div>
      </div>
      <div className="hcms">
        <nav className="hcms-nav" aria-label="Homepage sections">
          <h2>Homepage sections</h2>
          <ol>
            {NAV.map((n) => (
              <li key={n.key}>
                <Link href={`/admin/cms/homepage?section=${n.key}`} aria-current={current === n.key ? 'true' : undefined}>{n.label}</Link>
              </li>
            ))}
            {LATER.map((label) => (
              <li key={label}>
                <span className="is-muted">{label}<small>Coming in the next phase</small></span>
              </li>
            ))}
          </ol>
        </nav>
        {current === 'hero' ? <HeroPanel client={client} />
          : current === 'quick_access' ? <QuickPanel client={client} />
          : isListKey(current) ? <ListPanel client={client} section={current} />
          : <TextPanel client={client} section={current} />}
      </div>
    </DashboardShell>
  );
}
