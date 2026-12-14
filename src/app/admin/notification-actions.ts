'use server';

import { createClient } from '@/lib/supabase/server';

// Notifications for the signed-in person. Row level security returns only that person's rows,
// and mark-as-read changes only their own rows.

export type NotificationItem = { id: string; kind: string; title: string; body: string; link: string | null; read: boolean; at: string };

export async function getNotifications(): Promise<{ ok: boolean; unread: number; items: NotificationItem[] }> {
  const client = await createClient();
  const { data: { user } } = await client.auth.getUser();
  if (!user) return { ok: false, unread: 0, items: [] };
  const { data, error } = await client
    .from('notifications')
    .select('id,kind,title,body,link,read_at,created_at')
    .order('created_at', { ascending: false })
    .limit(30);
  if (error) return { ok: false, unread: 0, items: [] };
  const items = ((data ?? []) as { id: string; kind: string; title: string; body: string; link: string | null; read_at: string | null; created_at: string }[])
    .map((r) => ({ id: r.id, kind: r.kind, title: r.title, body: r.body, link: r.link, read: r.read_at !== null, at: r.created_at }));
  return { ok: true, unread: items.filter((i) => !i.read).length, items };
}

export async function markNotificationRead(id: string): Promise<boolean> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return false;
  const client = await createClient();
  const { error } = await client.rpc('mark_notifications_read', { p_ids: [id] });
  return !error;
}

export async function markAllNotificationsRead(): Promise<boolean> {
  const client = await createClient();
  const { error } = await client.rpc('mark_notifications_read', { p_ids: null });
  return !error;
}
