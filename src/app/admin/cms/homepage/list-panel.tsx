import { requireApprovedUser } from '@/lib/auth/guard';
import { ListSectionEditor } from '@/components/cms/list-section-editor';
import { LIST_SOURCE, readListContent, validateListContent, type ListKey } from '@/lib/homepage-lists';
import type { HeroRevision } from '@/components/cms/hero-editor';

type Guard = Awaited<ReturnType<typeof requireApprovedUser>>;

// One homepage list. Items come from the existing content tables, and only published items can be chosen.
export async function ListPanel({ client, section }: { client: Guard['client']; section: ListKey }) {
  const table = LIST_SOURCE[section];
  const [draftRes, publishedRes, revisionRes] = await Promise.all([
    client.from('homepage_list_drafts').select('content,updated_at').eq('section_key', section).maybeSingle(),
    client.from('homepage_sections').select('enabled,settings').eq('section_key', section).maybeSingle(),
    client.from('homepage_list_revisions').select('id,content,published_at').eq('section_key', section).order('published_at', { ascending: false }).limit(10),
  ]);

  const published = publishedRes.data
    ? readListContent((publishedRes.data.settings as { items?: unknown } | null)?.items, publishedRes.data.enabled)
    : { visible: true, items: [] };
  const draft = draftRes.data
    ? readListContent((draftRes.data.content as { items?: unknown }).items, (draftRes.data.content as { visible?: unknown }).visible)
    : null;

  // Options: published items only. News and announcements must also be due to appear.
  let query = client.from(table).select('id,title').eq('publication_status', 'published').order('title').limit(100);
  if (section === 'announcements' || section === 'news') {
    query = query.not('publish_at', 'is', null).lte('publish_at', new Date().toISOString());
  }
  const optionRes = await query;
  const options = (optionRes.data ?? []) as { id: string; title: string }[];

  // Titles for items already on the list, including any that are no longer published.
  const selectedIds = [...new Set([...(draft?.items ?? []), ...published.items].map((i) => i.id))];
  const titles: Record<string, string> = {};
  if (selectedIds.length > 0) {
    const named = await client.from(table).select('id,title').in('id', selectedIds);
    for (const row of (named.data ?? []) as { id: string; title: string }[]) titles[row.id] = row.title;
  }

  const revisions: HeroRevision[] = (revisionRes.data ?? []).map((r) => ({
    id: r.id,
    title: '',
    published_at: r.published_at,
    restorable: validateListContent(section, r.content).ok,
  }));
  const key = `list-${section}|${draftRes.data?.updated_at ?? 'none'}|${revisions[0]?.id ?? 'none'}`;

  return (
    <ListSectionEditor
      key={key}
      section={section}
      initialDraft={draft}
      published={published}
      hasDraft={Boolean(draft)}
      revisions={revisions}
      options={options}
      titles={titles}
    />
  );
}
