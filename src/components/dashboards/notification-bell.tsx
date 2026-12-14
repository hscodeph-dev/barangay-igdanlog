'use client';

import { useEffect, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { getNotifications, markAllNotificationsRead, markNotificationRead, type NotificationItem } from '@/app/admin/notification-actions';

const REFRESH_MS = 30000;
const KIND: Record<string, string> = {
  'account.registered': 'New registration', 'account.awaiting_approval': 'Awaiting approval', 'account.approved': 'Account approved',
  'account.rejected': 'Application rejected', 'account.suspended': 'Account suspended', 'account.reactivated': 'Account reactivated',
  'account.role_changed': 'Role changed', 'account.created': 'Account created', 'account.super_created': 'Super Admin created',
  'account.deleted': 'Account deleted', 'content.submitted': 'Submitted for approval', 'content.approved': 'Content approved',
  'content.rejected': 'Content returned', 'content.published': 'Content published',
};

function when(iso: string): string {
  return new Intl.DateTimeFormat('en-PH', { timeZone: 'Asia/Manila', dateStyle: 'medium', timeStyle: 'short' }).format(new Date(iso));
}

// The bell shows the unread count and refreshes every 30 seconds. Clicking an item opens the
// related page and marks it as read.
export function NotificationBell() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [unread, setUnread] = useState(0);
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [pending, start] = useTransition();

  useEffect(() => {
    let alive = true;
    async function load() {
      const res = await getNotifications();
      if (!alive) return;
      setUnread(res.unread);
      setItems(res.items);
      setLoading(false);
    }
    load();
    const timer = window.setInterval(load, REFRESH_MS);
    return () => {
      alive = false;
      window.clearInterval(timer);
    };
  }, []);

  function refresh() {
    start(async () => {
      const res = await getNotifications();
      setUnread(res.unread);
      setItems(res.items);
    });
  }

  function openItem(n: NotificationItem) {
    start(async () => {
      if (!n.read) await markNotificationRead(n.id);
      setOpen(false);
      if (n.link) router.push(n.link);
      refresh();
    });
  }

  return (
    <div className="nb">
      <button type="button" className="dv2-bell nb-button" aria-haspopup="true" aria-expanded={open} aria-label={`Notifications, ${unread} unread`} onClick={() => setOpen(!open)}>
        <span aria-hidden="true">🔔</span>
        {unread > 0 ? <b className="nb-count">{unread > 99 ? '99+' : unread}</b> : null}
      </button>

      {open ? (
        <div className="nb-panel" role="dialog" aria-label="Notifications">
          <div className="nb-head">
            <strong>Notifications</strong>
            <button type="button" className="nb-all" disabled={pending || unread === 0} onClick={() => start(async () => { await markAllNotificationsRead(); refresh(); })}>
              {pending ? 'Working...' : 'Mark All as Read'}
            </button>
          </div>
          {loading ? <p className="nb-empty">Loading...</p> : items.length === 0 ? <p className="nb-empty">No notifications yet.</p> : (
            <ul className="nb-list">
              {items.map((n) => (
                <li key={n.id}>
                  <button type="button" className={`nb-item${n.read ? '' : ' nb-unread'}`} onClick={() => openItem(n)} disabled={pending}>
                    <span className="nb-kind">{KIND[n.kind] ?? 'Update'}</span>
                    <strong>{n.title}</strong>
                    {n.body ? <span className="nb-body">{n.body}</span> : null}
                    <small>{when(n.at)} · {n.read ? 'Read' : 'Unread'}</small>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : null}
    </div>
  );
}
