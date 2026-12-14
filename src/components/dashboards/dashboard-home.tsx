import Link from 'next/link';
import type { HomeData, ListItem, StatCard } from '@/lib/dashboard-home';
import { greeting } from '@/lib/dashboard-home';
import { PhilippineClock } from '@/components/layout/philippine-clock';

const PALETTE = ['#00875a', '#2a7de1', '#7b4fd6', '#f08a24', '#e0364f', '#18a7a7', '#d7b651', '#6b7a90'];
const STATUS_TEXT: Record<string, string> = { draft: 'Draft', pending_review: 'Pending review', approved: 'Approved', published: 'Published', rejected: 'Rejected', archived: 'Archived' };
const STATUS_CLASS: Record<string, string> = { draft: 'dv2-st-draft', pending_review: 'dv2-st-pending', approved: 'dv2-st-approved', published: 'dv2-st-published', rejected: 'dv2-st-rejected', archived: 'dv2-st-draft' };

function StatCardView({ s, icon, color }: { s: StatCard; icon: string; color: string }) {
  const body = (
    <>
      <span className="dv2-stat-icon" style={{ background: color }} aria-hidden="true">{icon}</span>
      <div><span className="dv2-stat-label">{s.label}</span><strong className="dv2-stat-value">{s.value.toLocaleString('en-PH')}</strong></div>
    </>
  );
  return s.href ? <Link className="dv2-stat" href={s.href}>{body}</Link> : <article className="dv2-stat">{body}</article>;
}

function Donut({ rows }: { rows: { label: string; value: number }[] }) {
  const total = rows.reduce((a, r) => a + r.value, 0);
  let acc = 0;
  const stops = rows.map((r, i) => {
    const from = total ? (acc / total) * 100 : 0;
    acc += r.value;
    const to = total ? (acc / total) * 100 : 0;
    return `${PALETTE[i % PALETTE.length]} ${from}% ${to}%`;
  });
  return (
    <div className="dv2-donut-wrap">
      <div className="dv2-donut" style={{ background: total ? `conic-gradient(${stops.join(',')})` : '#e6ecea' }} role="img" aria-label={`${total} items in total`}>
        <div className="dv2-donut-hole"><strong>{total.toLocaleString('en-PH')}</strong><small>Total</small></div>
      </div>
      <ul className="dv2-legend">
        {rows.map((r, i) => (
          <li key={r.label}><span className="dv2-dot" style={{ background: PALETTE[i % PALETTE.length] }} /><span>{r.label}</span><b>{r.value.toLocaleString('en-PH')}</b></li>
        ))}
      </ul>
    </div>
  );
}

function ListCard({ items, empty }: { items: ListItem[]; empty: string }) {
  if (items.length === 0) return <p className="dv2-empty">{empty}</p>;
  return (
    <ul className="dv2-list">
      {items.map((it) => (
        <li key={it.id}>
          <div><strong>{it.title}</strong><small>{it.meta}</small></div>
          {it.status ? <span className={`dv2-status ${STATUS_CLASS[it.status] ?? ''}`}>{STATUS_TEXT[it.status] ?? it.status}</span> : null}
        </li>
      ))}
    </ul>
  );
}

export function DashboardHome({ data, title, quick, mineLabel }: { data: HomeData; title: string; quick: { label: string; href: string }[]; mineLabel: boolean }) {
  const colors = ['#00875a', '#2a7de1', '#7b4fd6', '#f08a24', '#e0364f', '#18a7a7', '#d7b651', '#6b7a90'];
  const icons = ['▣', '▤', '▦', '▰', '▧', '▶', '♜', '★'];
  const submissionRows = Object.entries(data.submissions).map(([k, v]) => ({ label: STATUS_TEXT[k] ?? k, value: v }));
  return (
    <div className="dv2-home">
      <div className="dv2-greet">
        <div>
          <p className="dv2-hello">{greeting()},</p>
          <h1 className="dv2-name">{data.name} <span aria-hidden="true">👋</span></h1>
          <p className="dv2-sub">{title} · Taguig City, Metro Manila</p>
        </div>
        <div className="dv2-clock"><PhilippineClock /></div>
      </div>

      <div className="dv2-stats">
        {data.stats.map((s, i) => <StatCardView key={s.label} s={s} icon={icons[i % icons.length]} color={colors[i % colors.length]} />)}
      </div>

      <div className="dv2-grid dv2-row-2">
        <section className="dv2-card dv2-span-2" aria-labelledby="ov-title">
          <div className="dv2-card-head"><h2 id="ov-title">{mineLabel ? 'My submission status' : 'Content overview'}</h2></div>
          {mineLabel ? (submissionRows.length ? <Donut rows={submissionRows} /> : <p className="dv2-empty">You have not created any content yet.</p>) : <Donut rows={data.overview} />}
        </section>
        <section className="dv2-card" aria-labelledby="ue-title">
          <div className="dv2-card-head"><h2 id="ue-title">Upcoming events</h2></div>
          <ListCard items={data.upcoming} empty="No upcoming events are published." />
        </section>
        <section className="dv2-card" aria-labelledby="pa-title">
          <div className="dv2-card-head"><h2 id="pa-title">{mineLabel ? 'Waiting for review' : 'Pending approvals'}</h2></div>
          <ListCard items={data.pending} empty={mineLabel ? 'Nothing of yours is waiting for review.' : 'Nothing is waiting for your review.'} />
        </section>
      </div>

      <div className="dv2-grid dv2-row-3">
        <section className="dv2-card dv2-span-2" aria-labelledby="an-title">
          <div className="dv2-card-head"><h2 id="an-title">Recent announcements</h2></div>
          <ListCard items={data.announcements} empty="No announcements yet." />
        </section>
        <section className="dv2-card" aria-labelledby="qa-title">
          <div className="dv2-card-head"><h2 id="qa-title">Quick actions</h2></div>
          {quick.length === 0 ? <p className="dv2-empty">No quick actions for your role yet.</p> : (
            <div className="dv2-quick">{quick.map((q) => <Link key={q.label} href={q.href} className="dv2-quick-btn">{q.label}</Link>)}</div>
          )}
        </section>
        <section className="dv2-card dv2-span-3" aria-labelledby="ra-title">
          <div className="dv2-card-head"><h2 id="ra-title">Recent activity</h2></div>
          {data.activity.length === 0 ? <p className="dv2-empty">No recent activity.</p> : (
            <ul className="dv2-activity">
              {data.activity.map((a) => <li key={a.id}><span className="dv2-act-who">{a.who}</span> {a.text}<small>{a.at}</small></li>)}
            </ul>
          )}
        </section>
      </div>
      {data.unread > 0 ? <p className="dv2-note">You have {data.unread} unread notification{data.unread === 1 ? '' : 's'}.</p> : null}
    </div>
  );
}
