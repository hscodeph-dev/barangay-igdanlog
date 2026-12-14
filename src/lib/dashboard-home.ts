import { createClient } from '@/lib/supabase/server';
import { loadStaffNames } from '@/lib/cms/data';
import type { DashboardRole } from '@/lib/dashboard-config';

// Figures for the dashboard. Every number comes from the database, read with the signed-in user's
// session, so each person sees only what their role allows. Nothing is estimated.

export type StatCard = { label: string; value: number; href: string | null };
export type ListItem = { id: string; title: string; meta: string; status: string | null; href: string | null };
export type ActivityItem = { id: string; text: string; who: string; at: string };
export type HomeData = {
  name: string;
  unread: number;
  waiting: number;
  stats: StatCard[];
  submissions: Record<string, number>;
  upcoming: ListItem[];
  announcements: ListItem[];
  pending: ListItem[];
  activity: ActivityItem[];
  overview: { label: string; value: number }[];
};

type Source = { table: string; label: string; href: string };
const BARANGAY_SOURCES: Source[] = [
  { table: 'announcements', label: 'Announcements', href: 'announcements' },
  { table: 'news', label: 'News & Updates', href: 'news-and-updates' },
  { table: 'events', label: 'Events', href: 'events' },
  { table: 'projects', label: 'Projects', href: 'projects-and-programs' },
  { table: 'gallery_photos', label: 'Gallery Photos', href: 'photo-management' },
  { table: 'gallery_videos', label: 'Gallery Videos', href: 'video-management' },
];
const SK_KINDS: { kind: string; label: string; href: string }[] = [
  { kind: 'announcement', label: 'SK Announcements', href: 'sk-announcements' },
  { kind: 'event', label: 'SK Events', href: 'sk-events' },
  { kind: 'project', label: 'SK Projects & Programs', href: 'sk-projects-and-programs' },
  { kind: 'photo', label: 'SK Gallery', href: 'sk-gallery' },
];
const PENDING_TABLES = ['announcements', 'news', 'events', 'projects', 'gallery_photos'];
const VERB: Record<string, string> = { submit: 'submitted', approve: 'approved', publish: 'published', reject: 'returned', archive: 'archived', revert: 'returned to draft', delete: 'deleted' };
const TABLE_NAME: Record<string, string> = { announcements: 'an announcement', news: 'a news article', events: 'an event', projects: 'a project', programs: 'a program', services: 'a service', sk_content: 'SK content', gallery_photos: 'a photo', gallery_videos: 'a video', tournaments: 'a tournament', barangay_information: 'barangay information', officials: 'an official' };

export function greeting(now: Date = new Date()): string {
  const h = Number(new Intl.DateTimeFormat('en-PH', { timeZone: 'Asia/Manila', hour: 'numeric', hour12: false }).format(now));
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
}

// The query builder type is not exported in a usable form, so the filter callback is typed loosely here.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Filter = (q: any) => any;
async function count(client: Awaited<ReturnType<typeof createClient>>, table: string, filters: Filter = (q) => q): Promise<number> {
  const { count: n, error } = await filters(client.from(table).select('id', { count: 'exact', head: true }));
  return error ? 0 : n ?? 0;
}

/** Counts for the header bell and the sidebar badge. Cheap: only what the sidebar needs. */
export async function getShellBadges(userId: string, role: DashboardRole): Promise<{ unread: number; waiting: number }> {
  const client = await createClient();
  const unread = await count(client, 'notifications', (q) => q.eq('user_id', userId).is('read_at', null));
  const tables = role.startsWith('sk') ? ['sk_content'] : PENDING_TABLES;
  let waiting = 0;
  for (const t of tables) {
    waiting += await count(client, t, (q) => t === 'sk_content' ? q.eq('publication_status', 'pending_review').neq('created_by', userId) : q.eq('publication_status', 'pending_review').neq('created_by', userId));
  }
  return { unread, waiting };
}

export async function getHomeData(userId: string, role: DashboardRole, assigned: string[], email: string): Promise<HomeData> {
  const client = await createClient();
  const isSk = role === 'sk_admin' || role === 'sk_official';
  const mine = role === 'barangay_official' || role === 'sk_official' || role === 'content_editor';
  const nowIso = new Date().toISOString();

  const { data: profile } = await client.from('profiles').select('full_name').eq('id', userId).maybeSingle();
  const name = (profile?.full_name as string | undefined)?.trim() || email;

  const unread = await count(client, 'notifications', (q) => q.eq('user_id', userId).is('read_at', null));

  // Stat cards
  const stats: StatCard[] = [];
  if (isSk) {
    for (const k of SK_KINDS) {
      const n = await count(client, 'sk_content', (q) => {
        let r = q.eq('kind', k.kind);
        if (mine) r = r.eq('created_by', userId);
        return r;
      });
      stats.push({ label: mine ? `My ${k.label.replace('SK ', '')}` : k.label, value: n, href: k.href });
    }
    const t = await count(client, 'tournaments', (q) => (mine ? q.eq('created_by', userId) : q));
    stats.push({ label: mine ? 'My tournaments' : 'Tournaments', value: t, href: 'tournament-management' });
  } else {
    const sources = role === 'content_editor' ? BARANGAY_SOURCES.filter((s) => assigned.includes(labelFor(s.table))) : BARANGAY_SOURCES;
    for (const s of sources) {
      const n = await count(client, s.table, (q) => (mine ? q.eq('created_by', userId) : q));
      stats.push({ label: mine ? `My ${s.label}` : s.label, value: n, href: s.href });
    }
  }

  // Content overview (by type) and my submission status
  const overview: { label: string; value: number }[] = stats.map((s) => ({ label: s.label, value: s.value }));
  const submissions: Record<string, number> = {};
  if (mine) {
    const tables = isSk ? ['sk_content'] : ['announcements', 'news', 'events', 'projects', 'gallery_photos'];
    for (const t of tables) {
      const { data } = await client.from(t).select('publication_status').eq('created_by', userId).limit(500);
      for (const r of (data ?? []) as { publication_status: string }[]) submissions[r.publication_status] = (submissions[r.publication_status] ?? 0) + 1;
    }
  }

  // Upcoming events
  const upcoming: ListItem[] = [];
  const evSource = isSk ? client.from('sk_content').select('id,title,event_at,location,slug').eq('kind', 'event').eq('publication_status', 'published').gte('event_at', nowIso).order('event_at').limit(3)
    : client.from('events').select('id,title,starts_at,location,slug').eq('publication_status', 'published').gte('starts_at', nowIso).order('starts_at').limit(3);
  const ev = await evSource;
  for (const r of (ev.data ?? []) as Record<string, unknown>[]) {
    const at = String(r.event_at ?? r.starts_at ?? '');
    upcoming.push({ id: String(r.id), title: String(r.title), meta: `${formatDate(at)}${r.location ? ` · ${String(r.location)}` : ''}`, status: null, href: null });
  }

  // Recent announcements (what this person can see)
  const announcements: ListItem[] = [];
  const an = isSk
    ? client.from('sk_content').select('id,title,publication_status,updated_at').eq('kind', 'announcement').order('updated_at', { ascending: false }).limit(3)
    : client.from('announcements').select('id,title,publication_status,updated_at').order('updated_at', { ascending: false }).limit(3);
  for (const r of ((await an).data ?? []) as Record<string, unknown>[]) {
    announcements.push({ id: String(r.id), title: String(r.title), meta: formatDate(String(r.updated_at)), status: String(r.publication_status), href: null });
  }

  // Waiting for review (for approvers) or my own items waiting (for drafters)
  const pending: ListItem[] = [];
  let waiting = 0;
  const pendingTables = isSk ? ['sk_content'] : PENDING_TABLES;
  for (const t of pendingTables) {
    waiting += await count(client, t, (q) => q.eq('publication_status', 'pending_review').neq('created_by', userId));
    const { data } = await client.from(t).select('id,title,updated_at,created_by').eq('publication_status', 'pending_review').order('updated_at', { ascending: false }).limit(3);
    for (const r of (data ?? []) as { id: string; title: string; updated_at: string; created_by: string | null }[]) {
      pending.push({ id: r.id, title: r.title, meta: `${t === 'sk_content' ? 'SK content' : t.replace('_', ' ')} · ${formatDate(r.updated_at)}`, status: 'pending_review', href: null });
    }
  }

  // Recent approval and content activity
  const log = await client.from('content_approvals').select('id,table_name,action,actor_id,created_at').order('created_at', { ascending: false }).limit(6);
  const logs = (log.data ?? []) as { id: string; table_name: string; action: string; actor_id: string | null; created_at: string }[];
  const names = await loadStaffNames(client, logs.map((l) => l.actor_id));
  const activity: ActivityItem[] = logs.map((l) => ({
    id: l.id,
    text: `${VERB[l.action] ?? l.action} ${TABLE_NAME[l.table_name] ?? 'an item'}`,
    who: l.actor_id === userId ? 'You' : (l.actor_id && names.get(l.actor_id)) || 'A staff member',
    at: formatDate(l.created_at),
  }));

  return {
    name,
    unread,
    waiting,
    stats,
    submissions,
    upcoming,
    announcements,
    pending: pending.slice(0, 5),
    activity,
    overview,
  };
}

function labelFor(table: string): string {
  return ({ announcements: 'Announcements', news: 'News & Updates', events: 'Events', projects: 'Photo Management', gallery_photos: 'Photo Management', gallery_videos: 'Video Management' } as Record<string, string>)[table] ?? '';
}

function formatDate(value: string): string {
  const ms = Date.parse(value);
  return Number.isNaN(ms) ? '-' : new Intl.DateTimeFormat('en-PH', { timeZone: 'Asia/Manila', month: 'short', day: 'numeric', year: 'numeric' }).format(new Date(ms));
}

/** The name to show in the top bar: the full name on the account, or the email if no name is set. */
export async function getDisplayName(userId: string, fallback: string): Promise<string> {
  const client = await createClient();
  const { data } = await client.from('profiles').select('full_name').eq('id', userId).maybeSingle();
  const name = typeof data?.full_name === 'string' ? data.full_name.trim() : '';
  return name || fallback;
}
