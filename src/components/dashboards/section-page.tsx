import '@/styles/dashboards.css';
import '@/styles/cms-module.css';
import {Suspense} from 'react';
import {notFound,redirect} from 'next/navigation';
import {requireApprovedUser} from '@/lib/auth/guard';
import {getDashboardData} from '@/lib/dashboard-data';
import {dashboardConfig,roleBase,type DashboardRole} from '@/lib/dashboard-config';
import {DashboardShell} from '@/components/dashboards/dashboard-shell';
import {CmsModule} from '@/components/cms/cms-module';
import {KeyedSections} from '@/components/cms/keyed-sections';
import {InquiriesPanel,SingletonPanel} from '@/components/cms/special-screens';
import {UsersPanel} from '@/components/cms/user-screens';
import {ActivityLogsPanel} from '@/components/cms/activity-logs-panel';
import {ApprovalQueue} from '@/components/cms/approval-queue';
import {PublishedContentPanel} from '@/components/cms/published-content-panel';
import {CmsLoading,CmsState} from '@/components/cms/states';
import {moduleForLabel} from '@/lib/cms/registry';

type SearchParams=Record<string,string|string[]|undefined>;

// Shared page for every sidebar item. Each role's route (for example
// /admin/dashboard/[section]) renders this with its own role, so the
// access check always runs before anything is shown.
export async function SectionPage({role,params,searchParams}:{role:DashboardRole;params:Promise<{section:string}>;searchParams:Promise<SearchParams>}){
  const {section}=await params;
  const sp=await searchParams;
  const {user}=await requireApprovedUser([role]);
  const data=await getDashboardData(user.id,role);
  const entry=dashboardConfig(role,data.assigned).nav.find(n=>n.slug===section);
  // The Home Page menu item opens the dedicated hero editor. The access check above has already run.
  if(entry?.label==='Home Page')redirect('/admin/cms/homepage');
  if(!entry){
    // Old addresses for removed menu items keep working: they open the new home of the same screen.
    const qs=new URLSearchParams(Object.entries(sp).filter(([,v])=>typeof v==='string') as [string,string][]).toString();
    const q=qs?`?${qs}`:'';
    if(section==='users-and-roles')redirect(`/admin/dashboard/user-management${q}`);
    if(section==='pending-approvals')redirect(`/admin/dashboard/user-management?status=pending`);
    if(section==='active-accounts')redirect(`/admin/dashboard/user-management?status=active`);
    if(section==='suspended-accounts')redirect(`/admin/dashboard/user-management?status=suspended`);
    if(section==='navigation-menu')redirect('/admin/customization#navigation');
    if(section==='website-settings')redirect('/admin/customization#site');
    notFound();
  }
  const def=moduleForLabel(entry.label);
  const base=roleBase[role];
  return <DashboardShell role={role} email={user.email||'Authorized user'} data={data} activeSlug={section}>
    {def?<Suspense fallback={<CmsLoading/>}>{def.special==='singleton'?<SingletonPanel def={def} returnTo={`${base}/${section}`} backHref={base} searchParams={sp}/>:def.special==='inquiries'?<InquiriesPanel def={def} returnTo={`${base}/${section}`} backHref={base} searchParams={sp}/>:def.special==='users'?<UsersPanel def={def} returnTo={`${base}/${section}`} backHref={base} searchParams={sp}/>:def.special==='activity'?<ActivityLogsPanel def={def} returnTo={`${base}/${section}`} searchParams={sp}/>:def.special==='published'?<PublishedContentPanel def={def} returnTo={`${base}/${section}`} searchParams={sp}/>:def.special==='approvals'?<ApprovalQueue userId={user.id} returnTo={`${base}/${section}`} backHref={base} searchParams={sp}/>:def.keyed?<KeyedSections def={def} userId={user.id} returnTo={`${base}/${section}`} backHref={base} searchParams={sp}/>:<CmsModule def={def} userId={user.id} returnTo={`${base}/${section}`} backHref={base} searchParams={sp}/>}</Suspense>:<CmsState variant="empty" text="This screen is not available yet."/>}
  </DashboardShell>
}
