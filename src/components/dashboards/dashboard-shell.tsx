import '@/styles/dashboard-v2.css';
import '@/styles/dashboard-theme.css';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { dashboardConfig, type DashboardRole } from '@/lib/dashboard-config';
import type { DashboardData } from '@/lib/dashboard-data';
import { getDisplayName, getHomeData, getShellBadges } from '@/lib/dashboard-home';
import { ThemeToggle } from '@/components/dashboards/theme-toggle';
import { NotificationBell } from '@/components/dashboards/notification-bell';
import { signOut } from '@/app/admin/actions';
import { DashboardHome } from '@/components/dashboards/dashboard-home';
import { SidebarNav } from '@/components/dashboards/sidebar-nav';

const ICON: Record<string, string> = {
  'Dashboard': '⌂', 'My Profile': '☺', 'My Submissions': '▤', 'Home Page': '⌂', 'Barangay Information': 'ⓘ', 'Officials': '♙',
  'Announcements': '◉', 'News & Updates': '▤', 'Events': '▦', 'Services': '▥', 'Projects & Programs': '▰', 'SK Corner': '♧',
  'Tournaments': '♜', 'Gallery': '▧', 'Documents': '▤', 'Emergency Information': '✚', 'Contact Information': '☎', 'FAQs': '?',
  'Contact Inquiries': '✉', 'Users & Roles': '♙', 'Pending Approvals': '⏳', 'Activity Logs': '◷', 'Content Approvals': '✔',
  'SK Content Approvals': '✔', 'SK Announcements': '◉', 'SK Events': '▦', 'SK Projects & Programs': '▰', 'SK Gallery': '▧',
  'Tournament Management': '♜', 'Photo Management': '▧', 'Video Management': '▶', 'Photo Albums': '▧', 'SK Information': 'ⓘ',
  'SK Officials': '♙', 'Program Categories': '▣', 'Event Categories': '▣', 'News Categories': '▣', 'Announcement Categories': '▣', 'Service Categories': '▣',
};

// Quick actions on the home page open the matching screen (the New form when there is one).
const QUICK: Record<string, { target: string; query?: string }> = {
  'Create Announcement': { target: 'Announcements', query: 'new=1' }, 'Add News': { target: 'News & Updates', query: 'new=1' },
  'Create Event': { target: 'Events', query: 'new=1' }, 'Add Tournament': { target: 'Tournament Management', query: 'new=1' },
  'Add Tournament Info': { target: 'Tournament Management', query: 'new=1' }, 'Add Project': { target: 'Projects', query: 'new=1' },
  'Upload Photos': { target: 'Photo Management', query: 'new=1' }, 'Add Video Link': { target: 'Video Management', query: 'new=1' },
  'Manage Users': { target: 'Users & Roles' }, 'Manage Documents': { target: 'Documents' }, 'Review Approvals': { target: 'Content Approvals' },
  'Create SK Announcement': { target: 'SK Announcements', query: 'new=1' }, 'Create SK Event': { target: 'SK Events', query: 'new=1' },
  'Create Tournament': { target: 'Tournament Management', query: 'new=1' }, 'Add SK Project': { target: 'SK Projects & Programs', query: 'new=1' },
  'Manage Teams': { target: 'Teams & Players' }, 'My Submissions': { target: 'My Submissions' }, 'View My Submissions': { target: 'My Submissions' },
};

export async function DashboardShell({ role, email, data, activeSlug, children }: { role: DashboardRole; email: string; data: DashboardData; activeSlug?: string; children?: ReactNode }) {
  const c = dashboardConfig(role, data.assigned);
  const active = activeSlug ? c.nav.find((n) => n.slug === activeSlug) : undefined;
  const badges = await getShellBadges(await currentUserId(), role);
  const userId0 = await currentUserId();
  const shownName = await getDisplayName(userId0, email);
  const initials = shownName.split(/\s+/).filter(Boolean).map((w) => w[0]).join('').slice(0, 2).toUpperCase() || 'U';

  let body: ReactNode;
  if (children) {
    body = <div className="dv2-content">{children}</div>;
  } else if (active) {
    body = <div className="dv2-content"><h1 className="dv2-name">{active.label}</h1><p className="dv2-sub">This section is not available yet.</p></div>;
  } else {
    const home = await getHomeData(await currentUserId(), role, data.assigned, email);
    const quick = c.actions
      .map((a) => ({ a, t: QUICK[a] }))
      .filter((x): x is { a: string; t: { target: string; query?: string } } => Boolean(x.t))
      .map(({ a, t }) => {
        const nav = c.nav.find((n) => n.label === t.target);
        return nav ? { label: a, href: nav.href + (t.query ? `?${t.query}` : '') } : null;
      })
      .filter((x): x is { label: string; href: string } => x !== null);
    const mine = role === 'barangay_official' || role === 'sk_official' || role === 'content_editor';
    body = <div className="dv2-content"><DashboardHome data={home} title={c.title} quick={quick} mineLabel={mine} /></div>;
  }

  const headings = c.nav.map((item, i) => (i === 0 || c.nav[i - 1].group !== item.group ? item.group : null));
  return (
    <div className="dv2-app">
      <aside className="dv2-side">
        <div className="dv2-brand"><span className="dv2-seal" aria-hidden="true">BI</span><div><strong>Barangay Igdanlog</strong><small>Taguig City, Metro Manila</small></div></div>
        <SidebarNav label={`${c.title} navigation`}>
          {c.nav.map((item, i) => {
            const heading = headings[i];
            const current = activeSlug ? item.slug === activeSlug : item.slug === '' && !activeSlug;
            const isApprovals = item.label === 'Content Approvals' || item.label === 'SK Content Approvals';
            return (
              <div key={item.href}>
                {heading ? <p className="dv2-group">{heading}</p> : null}
                <Link href={item.href} aria-current={current ? 'page' : undefined}>
                  <span className="dv2-ico" aria-hidden="true">{ICON[item.label] ?? '▣'}</span>
                  <span>{item.label}</span>
                  {isApprovals && badges.waiting > 0 ? <span className="dv2-badge">{badges.waiting}</span> : null}
                </Link>
              </div>
            );
          })}
        </SidebarNav>
        <div className="dv2-foot"><Link href="/">View website ↗</Link></div>
      </aside>

      <div className="dv2-main">
        <header className="dv2-top">
          <NotificationBell />
          <ThemeToggle />
          <div className="dv2-acct">
            <span className="dv2-avatar" aria-hidden="true">{initials}</span>
            <div><strong>{shownName}</strong><small>{c.title}</small></div>
            <form action={signOut}><button className="dv2-signout" type="submit">Sign out</button></form>
          </div>
        </header>
        {body}
      </div>
    </div>
  );
}

async function currentUserId(): Promise<string> {
  const { createClient } = await import('@/lib/supabase/server');
  const client = await createClient();
  const { data: { user } } = await client.auth.getUser();
  return user?.id ?? '';
}
