import Link from 'next/link';
import {PhilippineClock} from '@/components/layout/philippine-clock';
import {dashboardConfig,type DashboardRole} from '@/lib/dashboard-config';
import type {DashboardData} from '@/lib/dashboard-data';
import {signOut} from '@/app/admin/actions';

const labels:Record<string,string>={announcements:'Announcements',news:'News & Updates',events:'Events',projects:'Projects',programs:'Programs',gallery_photos:'Gallery Photos',gallery_videos:'Gallery Videos',tournaments:'Tournaments',contact_inquiries:'Contact Inquiries'};

// Which record counts are relevant to which menu section.
const sectionCounts:Record<string,string[]>={'Announcements':['announcements'],'News & Updates':['news'],'Events':['events'],'Projects & Programs':['projects','programs'],'Photo Management':['gallery_photos'],'Video Management':['gallery_videos'],'Gallery':['gallery_photos','gallery_videos'],'Tournaments':['tournaments'],'Contact Inquiries':['contact_inquiries']};

export function DashboardShell({role,email,data,activeSlug}:{role:DashboardRole;email:string;data:DashboardData;activeSlug?:string}){
  const c=dashboardConfig(role,data.assigned);
  const active=activeSlug?c.nav.find(n=>n.slug===activeSlug):undefined;
  const counts=Object.entries(data.counts).filter(([key])=>role==='super_admin'||(role.startsWith('sk')?['announcements','events','tournaments','projects','programs','gallery_photos','gallery_videos'].includes(key):['announcements','news','events','projects','programs','gallery_photos','contact_inquiries'].includes(key)));
  const sectionStats=active?counts.filter(([key])=>(sectionCounts[active.label]||[]).includes(key)):[];
  const hrefFor=(label:string)=>c.nav.find(n=>n.label===label)?.href||c.base;
  const selectedSlug=active?active.slug:'';

  return <div className="d15-app">
    <aside className="d15-sidebar">
      <div className="d15-brand"><span className="d15-seal">BI</span><div><strong>Barangay Igdanlog</strong><small>Taguig City, Metro Manila</small></div></div>
      <div className="d15-navscroll">
        <nav aria-label={`${c.title} navigation`}>
          {c.nav.map((item,i)=><div key={item.href}>
            <small>{i===0||c.nav[i-1]?.group!==item.group?item.group:''}</small>
            <Link href={item.href} className={item.slug===selectedSlug?'selected':''} aria-current={item.slug===selectedSlug?'page':undefined}>{item.label}</Link>
          </div>)}
        </nav>
      </div>
      <Link className="d15-view" href="/">↗ View Website</Link>
    </aside>

    <div className="d15-main">
      <header className="d15-top">
        <div><strong>Barangay Igdanlog</strong><small>Taguig City, Metro Manila</small></div>
        <div className="d15-clock"><PhilippineClock/></div>
        <div className="d15-account"><span>♟</span><div><strong>{email}</strong><small>{c.title}</small></div></div>
      </header>

      {active?<main className="d15-content" id="overview">
        <div className="d15-greeting">
          <div><h1>{active.label}</h1><p><Link href={c.base}>← Back to dashboard</Link></p></div>
          <span className="d15-role">{c.title}</span>
        </div>
        {sectionStats.length>0&&<div className="d15-stats">{sectionStats.map(([key,value])=><article key={key}><span className="d15-stat-icon">▣</span><div><small>{labels[key]||key}</small><strong>{value===null?'Unavailable':value.toLocaleString('en-PH')}</strong></div></article>)}</div>}
        {active.slug==='my-profile'?<section className="d15-panel"><h2>My Account</h2><p>{email}</p><form action={signOut}><button className="d15-logout">Sign Out</button></form></section>
        :active.slug==='my-submissions'?<section className="d15-panel"><h2>My Submissions</h2><p>Submission workflow will be enabled after authorization and audit controls are complete.</p></section>
        :<section className="d15-panel"><h2>{active.label}</h2><p>The management workflow for this section is pending implementation. Editing stays disabled until server-authorized workflows and audit controls are in place.</p>{sectionStats.length>0&&<p>Counts above reflect database records your account can access.</p>}</section>}
      </main>

      :<main className="d15-content" id="overview">
        <div className="d15-greeting"><div><h1>{c.title} Dashboard</h1><p>Welcome to your authorized Barangay Igdanlog workspace.</p></div><span className="d15-role">{c.title}</span></div>
        <div className="d15-stats">{counts.map(([key,value])=><article key={key}><span className="d15-stat-icon">▣</span><div><small>{labels[key]||key}</small><strong>{value===null?'Unavailable':value.toLocaleString('en-PH')}</strong></div></article>)}</div>
        <div className="d15-panels">
          <section className="d15-panel"><h2>Content Overview</h2><p>Counts above reflect accessible database records. Unavailable metrics are not estimated.</p><div className="d15-bars">{counts.slice(0,5).map(([key,value])=><div key={key}><span>{labels[key]}</span><b>{value??'—'}</b></div>)}</div></section>
          <section className="d15-panel"><h2>Quick Actions</h2><div className="d15-actions">{c.actions.map(x=><span key={x} title="CMS editor scheduled for Phase 15 completion">{x}</span>)}</div><p>Editing actions remain disabled until server-authorized workflows are implemented.</p></section>
        </div>
        <div className="d15-panels">
          <section className="d15-panel"><h2>Recent Activity</h2>{data.recent.length?data.recent.map(x=><p key={x.id}>{x.action} · {x.created_at.slice(0,10)}</p>):<p>No authorized recent activity available.</p>}</section>
          <section className="d15-panel"><h2>Dashboard Modules</h2><div className="d15-modules">{c.modules.map(x=><article key={x}><strong><Link href={hrefFor(x)}>{x}</Link></strong><small>Management workflow pending implementation</small></article>)}</div></section>
        </div>
        <section className="d15-panel"><h2>Additional Widgets</h2><div className="d15-widgets">{c.widgets.map(x=><article key={x}><strong>{x}</strong><p>No verified data is available for this widget yet.</p></article>)}</div></section>
        <section className="d15-panel" id="profile"><h2>My Account</h2><p>{email}</p><form action={signOut}><button className="d15-logout">Sign Out</button></form></section>
        <section id="submissions" className="d15-panel"><h2>My Submissions</h2><p>Submission workflow will be enabled after authorization and audit controls are complete.</p></section>
      </main>}
    </div>
  </div>
}
