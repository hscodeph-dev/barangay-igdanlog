import { requireApprovedUser } from '@/lib/auth/guard';
import { ListSectionEditor } from '@/components/cms/list-section-editor';
import { LIST_SOURCE, LIST_TITLE_COLUMN, readListContent, validateListContent, type ListContent, type ListKey } from '@/lib/homepage-lists';
import type { HeroRevision } from '@/components/cms/hero-editor';

type Guard = Awaited<ReturnType<typeof requireApprovedUser>>;

// One homepage list. Items come from the existing content tables, and only published items can be chosen.
export async function ListPanel({ client, section }: { client: Guard['client']; section: ListKey }) {
  const table = LIST_SOURCE[section];
  const [draftRes, publishedRes, revisionRes] = await Promise.all([
    client.from('homepage_list_drafts').select('content,updated_at').eq('section_key', section).maybeSingle(),
    client.from('homepage_sections').select('title,body,enabled,settings').eq('section_key', section).maybeSingle(),
    client.from('homepage_list_revisions').select('id,content,published_at').eq('section_key', section).order('published_at', { ascending: false }).limit(10),
  ]);

  // Heading and description come from the section row (published) or the draft content.
  const publishedRow = publishedRes.data;
  const published: ListContent = {
    ...(publishedRow
      ? readListContent((publishedRow.settings as { items?: unknown } | null)?.items, (publishedRow.settings as { visible?: unknown } | null)?.visible)
      : { visible: true, items: [] }),
    heading: publishedRow?.title ?? '',
    body: publishedRow?.body ?? '',
  };
  const draftContent = draftRes.data?.content as { items?: unknown; visible?: unknown; heading?: unknown; body?: unknown } | undefined;
  const draft: ListContent | null = draftRes.data && draftContent
    ? {
        ...readListContent(draftContent.items, draftContent.visible),
        heading: typeof draftContent.heading === 'string' ? draftContent.heading : '',
        body: typeof draftContent.body === 'string' ? draftContent.body : '',
      }
    : null;

  // Options: published items only. News and announcements must also be due to appear.
  const titleColumn = LIST_TITLE_COLUMN[section];
  let query = client.from(table).select(`id,title:${titleColumn}`).eq('publication_status', 'published').order(titleColumn).limit(100);
  if (section === 'announcements' || section === 'news') {
    query = query.not('publish_at', 'is', null).lte('publish_at', new Date().toISOString());
  }
  const optionRes = await query;
  const options = (optionRes.data ?? []) as unknown as { id: string; title: string }[];

  // Titles for items already on the list, including any that are no longer published.
  const selectedIds = [...new Set([...(draft?.items ?? []), ...published.items].map((i) => i.id))];
  const titles: Record<string, string> = {};
  if (selectedIds.length > 0) {
    const named = await client.from(table).select(`id,title:${titleColumn}`).in('id', selectedIds);
    for (const row of (named.data ?? []) as unknown as { id: string; title: string }[]) titles[row.id] = row.title;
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
