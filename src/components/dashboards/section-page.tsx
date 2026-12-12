import '@/styles/dashboards.css';
import {notFound} from 'next/navigation';
import {requireApprovedUser} from '@/lib/auth/guard';
import {getDashboardData} from '@/lib/dashboard-data';
import {dashboardConfig,type DashboardRole} from '@/lib/dashboard-config';
import {DashboardShell} from '@/components/dashboards/dashboard-shell';

// Shared page for every sidebar item. Each role's route (for example
// /admin/dashboard/[section]) renders this with its own role, so the
// access check always runs before anything is shown.
export async function SectionPage({role,params}:{role:DashboardRole;params:Promise<{section:string}>}){
  const {section}=await params;
  const {user}=await requireApprovedUser([role]);
  const data=await getDashboardData(user.id,role);
  const known=dashboardConfig(role,data.assigned).nav.some(n=>n.slug===section);
  if(!known)notFound();
  return <DashboardShell role={role} email={user.email||'Authorized user'} data={data} activeSlug={section}/>
}
