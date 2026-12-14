import '@/styles/dashboards.css';
import '@/styles/cms-module.css';
import '@/styles/homepage.css';
import '@/styles/hero-banner.css';
import '@/styles/homepage-cms.css';
import { requireApprovedUser } from '@/lib/auth/guard';
import { getDashboardData } from '@/lib/dashboard-data';
import { DashboardShell } from '@/components/dashboards/dashboard-shell';
import { HeroEditor, type HeroRevision } from '@/components/cms/hero-editor';
import { HERO_DEFAULTS, normalizeHero, validateHeroContent } from '@/lib/homepage-hero';

export default async function Page() {
  const { client, user } = await requireApprovedUser(['super_admin']);
  const data = await getDashboardData(user.id, 'super_admin');

  const [draftRes, publishedRes, revisionRes] = await Promise.all([
    client.from('homepage_hero_drafts').select('content,updated_at').eq('section_key', 'hero').maybeSingle(),
    client.from('homepage_sections').select('title,subtitle,body,image_path,settings').eq('section_key', 'hero').maybeSingle(),
    client.from('homepage_revisions').select('id,content,published_at').eq('section_key', 'hero').order('published_at', { ascending: false }).limit(10),
  ]);

  // The published row may be empty before the first publish. Show the public defaults in that case so the editor is not blank.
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

  const key = `${draftRes.data?.updated_at ?? 'none'}|${revisions[0]?.id ?? 'none'}`;

  return (
    <DashboardShell role="super_admin" email={user.email || 'Authorized user'} data={data} activeSlug="homepage-cms">
      <div className="d15-greeting">
        <div>
          <h1>Home Page</h1>
          <p>Edit the hero banner. Changes are saved as a draft and go live only when you publish them.</p>
        </div>
      </div>
      <HeroEditor
        key={key}
        initialDraft={draft}
        published={published}
        hasDraft={Boolean(draft)}
        revisions={revisions}
        supabaseUrl={process.env.NEXT_PUBLIC_SUPABASE_URL ?? ''}
      />
    </DashboardShell>
  );
}
