import type { SupabaseClient } from '@supabase/supabase-js';
import type { CmsModuleDef } from '@/lib/cms/registry';
import { isStatus, type CmsCaps, type CmsStatus } from '@/lib/cms/workflow';
import { listConfigOf } from '@/lib/cms/registry';
import { isUuid } from '@/lib/cms/forms';

// Read-side helpers. Everything runs with the signed-in user's session, so the
// database's row level security decides which rows come back.

export const PAGE_SIZE = 10;

export type CmsRow = {
  id: string;
  title: string;
  publication_status: CmsStatus;
  updated_at: string;
  created_at?: string | null;
  created_by?: string | null;
  category_id?: string | null;
  slug?: string | null;
  publish_at?: string | null;
  rejection_reason?: string | null;
  /** readable label from the module's badge column (for example "SK" or "Quick facts") */
  badge?: string | null;
};

export type HistoryEntry = {
  id: string;
  action: string;
  actor_id: string | null;
  reason: string | null;
  created_at: string;
};

export function escapeLike(input: string): string {
  return input.slice(0, 80).replace(/[\\%_]/g, (c) => `\\${c}`).replace(/[(),"*]/g, ' ').replace(/\s+/g, ' ').trim();
}

export function parsePage(value: string | undefined): number {
  const n = Number.parseInt(value ?? '1', 10);
  return Number.isFinite(n) && n >= 1 && n <= 10000 ? n : 1;
}

export async function loadCaps(client: SupabaseClient, def: CmsModuleDef): Promise<{ caps: CmsCaps; setupMissing: boolean }> {
  const ask = (level: string) => client.rpc('cms_can', { p_table: def.table, p_level: level });
  const [d, a, p] = await Promise.all([ask('draft'), ask('approve'), ask('publish')]);
  const failure = [d, a, p].find((r) => r.error);
  if (failure?.error) {
    const missing = /could not find the function|does not exist|schema cache/i.test(failure.error.message);
    return { caps: { draft: false, approve: false, publish: false }, setupMissing: missing };
  }
  return { caps: { draft: d.data === true, approve: a.data === true, publish: p.data === true }, setupMissing: false };
}

export async function listRecords(
  client: SupabaseClient,
  def: CmsModuleDef,
  opts: { q: string; status: string; page: number },
): Promise<{ rows: CmsRow[]; total: number; error: boolean }> {
  const cfg = listConfigOf(def);
  const hasPublishAt = def.fields.some((f) => f.name === 'publish_at');
  const cols = ['id', cfg.titleColumn === 'title' ? 'title' : `title:${cfg.titleColumn}`, 'publication_status', 'updated_at'];
  if (cfg.hasSlug) cols.push('slug');
  if (cfg.hasCategory) cols.push('category_id');
  if (cfg.hasOwner) cols.push('created_by');
  if (cfg.hasCreatedAt) cols.push('created_at');
  if (cfg.hasReview) cols.push('rejection_reason');
  if (hasPublishAt) cols.push('publish_at');
  if (cfg.badge) cols.push(cfg.badge.column);

  const from = (opts.page - 1) * PAGE_SIZE;
  let query = client.from(def.table).select(cols.join(','), { count: 'exact' });
  if (cfg.filter) query = query.eq(cfg.filter.column, cfg.filter.value);
  if (isStatus(opts.status)) query = query.eq('publication_status', opts.status);
  const q = escapeLike(opts.q);
  if (q) query = query.ilike(cfg.titleColumn, `%${q}%`);
  const { data, count, error } = await query
    .order('updated_at', { ascending: false })
    .range(from, from + PAGE_SIZE - 1);
  if (error) {
    console.error('CMS list failed', def.table, error.code);
    return { rows: [], total: 0, error: true };
  }
  const rows = ((data ?? []) as unknown as Record<string, unknown>[]).map((r) => {
    const badgeRaw = cfg.badge ? String(r[cfg.badge.column] ?? '') : '';
    return {
      ...(r as unknown as CmsRow),
      badge: cfg.badge ? cfg.badge.labels[badgeRaw] ?? (badgeRaw || null) : null,
    } as CmsRow;
  });
  return { rows, total: count ?? 0, error: false };
}

export async function loadRecord(
  client: SupabaseClient,
  def: CmsModuleDef,
  id: string,
): Promise<Record<string, unknown> | null> {
  if (!isUuid(id)) return null;
  const { data, error } = await client.from(def.table).select('*').eq('id', id).maybeSingle();
  if (error) {
    console.error('CMS load failed', def.table, error.code);
    return null;
  }
  return (data as Record<string, unknown> | null) ?? null;
}

export async function loadCategories(
  client: SupabaseClient,
  def: CmsModuleDef,
): Promise<{ id: string; name: string }[]> {
  if (!def.categoryTable) return [];
  const base = client.from(def.categoryTable).select('id,name');
  const { data } = await (def.categoryOrderColumn === null ? base : base.order(def.categoryOrderColumn ?? 'display_order')).order('name');
  return (data ?? []) as { id: string; name: string }[];
}

/** id -> full name, for the creators and reviewers shown on the screen. Empty if not available. */
export async function loadStaffNames(client: SupabaseClient, ids: (string | null)[]): Promise<Map<string, string>> {
  const unique = [...new Set(ids.filter((x): x is string => typeof x === 'string'))].slice(0, 100);
  const map = new Map<string, string>();
  if (unique.length === 0) return map;
  const { data, error } = await client.rpc('cms_staff_names', { p_ids: unique });
  if (error || !Array.isArray(data)) return map;
  for (const row of data as { id: string; full_name: string }[]) map.set(row.id, row.full_name);
  return map;
}

export async function loadHistory(
  client: SupabaseClient,
  def: CmsModuleDef,
  id: string,
): Promise<HistoryEntry[]> {
  const { data } = await client
    .from('content_approvals')
    .select('id,action,actor_id,reason,created_at')
    .eq('table_name', def.table)
    .eq('record_id', id)
    .order('created_at', { ascending: false })
    .limit(30);
  return (data ?? []) as HistoryEntry[];
}

export type CommitteeState = { committees: { id: string; name: string }[]; selected: string[] };

/** Committees a staff member may assign, and the ones already assigned to this official. */
export async function loadCommitteeState(client: SupabaseClient, officialId: string): Promise<CommitteeState> {
  if (!isUuid(officialId)) return { committees: [], selected: [] };
  const [{ data: committees }, { data: links }] = await Promise.all([
    client.from('committees').select('id,name').order('name'),
    client.from('official_committees').select('committee_id').eq('official_id', officialId),
  ]);
  return {
    committees: (committees ?? []) as { id: string; name: string }[],
    selected: ((links ?? []) as { committee_id: string }[]).map((l) => l.committee_id),
  };
}

export type CatalogRow = { id: string; name: string; slug: string | null; display_order: number | null };

/** Category lists: shown by name and order, with an optional name search. */
export async function listCatalog(client: SupabaseClient, def: CmsModuleDef, opts: { q: string; page: number }): Promise<{ rows: CatalogRow[]; total: number; error: boolean }> {
  const from = (opts.page - 1) * PAGE_SIZE;
  let query = client.from(def.table).select('id,name,slug,display_order', { count: 'exact' });
  const q = escapeLike(opts.q);
  if (q) query = query.ilike('name', `%${q}%`);
  const orderCol = listConfigOf(def).orderColumn;
  let ordered = orderCol ? query.order(orderCol) : query;
  ordered = ordered.order('name');
  const { data, count, error } = await ordered.range(from, from + PAGE_SIZE - 1);
  if (error) {
    console.error('CMS catalog list failed', def.table, error.code);
    return { rows: [], total: 0, error: true };
  }
  return { rows: (data ?? []) as CatalogRow[], total: count ?? 0, error: false };
}

/** The requirement lines of a service, in order. Staff may read them for drafts they can see. */
export async function loadRequirements(client: SupabaseClient, serviceId: string): Promise<string[]> {
  if (!isUuid(serviceId)) return [];
  const { data } = await client.from('service_requirements').select('description').eq('service_id', serviceId).order('display_order');
  return ((data ?? []) as { description: string }[]).map((r) => r.description);
}

export type ProjectUpdateRow = { id: string; title: string; body: string; progress_percent: number | null; created_at: string };

/** Progress updates of a project, newest first. */
export async function loadProjectUpdates(client: SupabaseClient, projectId: string): Promise<ProjectUpdateRow[]> {
  if (!isUuid(projectId)) return [];
  const { data } = await client.from('project_updates').select('id,title,body,progress_percent,created_at').eq('project_id', projectId).order('created_at', { ascending: false }).limit(50);
  return (data ?? []) as ProjectUpdateRow[];
}

export type EngineTeam = { id: string; name: string; seed: number | null };
export type EnginePlayer = { id: string; team_id: string; display_name: string; private_contact: string | null };
export type EngineMatch = {
  id: string; round_number: number; bracket_side: string; match_number: number;
  team_a: string | null; team_b: string | null; score_a: number | null; score_b: number | null;
  status: string; winner_id: string | null;
};
export type TournamentEngine = { teams: EngineTeam[]; players: EnginePlayer[]; matches: EngineMatch[] };

/** Teams, players (staff only) and matches of one tournament, in the order they are shown. */
export async function loadTournamentEngine(client: SupabaseClient, tournamentId: string): Promise<TournamentEngine> {
  if (!isUuid(tournamentId)) return { teams: [], players: [], matches: [] };
  const [teams, players, matches] = await Promise.all([
    client.from('tournament_teams').select('id,name,seed').eq('tournament_id', tournamentId).order('seed', { nullsFirst: false }).order('name'),
    client.from('tournament_players').select('id,team_id,display_name,private_contact').eq('tournament_id', tournamentId).order('display_name'),
    client.from('tournament_matches').select('id,round_number,bracket_side,match_number,team_a,team_b,score_a,score_b,status,winner_id').eq('tournament_id', tournamentId).order('bracket_side').order('round_number').order('match_number'),
  ]);
  return {
    teams: (teams.data ?? []) as EngineTeam[],
    players: (players.data ?? []) as EnginePlayer[],
    matches: (matches.data ?? []) as EngineMatch[],
  };
}

/** Choices for every 'category' field of a module (categories, albums, ...), keyed by field name. */
export async function loadFieldOptions(client: SupabaseClient, def: CmsModuleDef): Promise<Record<string, { id: string; name: string }[]>> {
  const out: Record<string, { id: string; name: string }[]> = {};
  for (const f of def.fields) {
    if (f.type !== 'category') continue;
    const table = f.relation?.table ?? def.categoryTable;
    if (!table) continue;
    const label = f.relation?.label ?? 'name';
    const cols: string = `id,name:${label}`;
    const { data } = await client.from(table).select(cols).order(label);
    out[f.name] = ((data ?? []) as unknown as { id: string; name: string }[]);
  }
  return out;
}
