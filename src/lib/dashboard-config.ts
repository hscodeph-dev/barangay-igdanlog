export type DashboardRole='super_admin'|'barangay_admin'|'barangay_official'|'sk_admin'|'sk_official'|'content_editor';
// These screens live on the Appearance & Customization page, in the section named after the anchor.
const SUPER_CUSTOMIZATION:Record<string,string>={'SK Corner':'/sk','Appearance / Customization':'/admin/customization','Navigation Menu':'/admin/customization#navigation','Website Settings':'/admin/customization#site'};

export type NavEntry={label:string;href:string;group:string;slug:string};
export const roleBase:Record<DashboardRole,string>={super_admin:'/admin/dashboard',barangay_admin:'/admin/barangay',barangay_official:'/admin/barangay-official',sk_admin:'/admin/sk',sk_official:'/admin/sk-official',content_editor:'/admin/editor'};
export const slugify=(label:string)=>label.toLowerCase().replace(/&/g,'and').replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'');
const common=[{label:'Dashboard',slug:'',group:'MAIN'},{label:'My Profile',slug:'my-profile',group:'MY ACCOUNT'},{label:'My Submissions',slug:'my-submissions',group:'MY WORK'}];
const barangay=['Barangay Information','Population Statistics','Community Facilities','Achievements','Officials','Announcements','Announcement Categories','News & Updates','News Categories','Events','Services','Service Categories','Content Approvals','Projects','Programs','Program Categories','Event Categories','Photo Management','Photo Albums','Gallery Categories','Video Management','Documents'];
const sk=['SK Information','SK Officials','SK Announcements','SK Projects & Programs','SK Events','Tournament Management','Tournament Categories','Teams & Players','Match Scheduling','Match Results','Standings & Brackets','SK Gallery','Photo Management','Video Management'];
// Duplicate items were removed: the account states live inside User Management, and the navigation
// and website settings live inside Appearance / Customization. Old links redirect (see SectionPage).
const global=['Home Page','Barangay Information','Officials','Announcements','News & Updates','Events','Services','Projects & Programs','SK Corner','Tournaments','Gallery','Documents','Emergency Information','Contact Information','Contact Inquiries','FAQs','Appearance / Customization','User Management','Published Content','Activity Logs','Backup & Maintenance'];
const config:Record<DashboardRole,{title:string;modules:string[];widgets:string[];actions:string[]}>={
 super_admin:{title:'Super Admin',modules:[...global,'Homepage Lists'],widgets:['Website Visitors','Content Overview','System Status','Recent Announcements','Upcoming Events','Ongoing Projects','Pending Account Approvals','Recent Activity'],actions:['Create Announcement','Add News','Create Event','Manage Users','Review Approvals']},
 barangay_admin:{title:'Barangay Admin',modules:[...barangay,'Emergency Information','Contact Information','Contact Inquiries','FAQs','Content Approvals','Published Content'],widgets:['Website Visitors','Content Overview','System Status','Recent Announcements','Upcoming Events','Ongoing Projects','Pending Content Approvals','Recent Activity'],actions:['Create Announcement','Add News','Create Event','Review Content']},
 barangay_official:{title:'Barangay Official',modules:['Announcements','News & Updates','Events','Assigned Projects & Programs','Gallery'],widgets:['My Submissions','Community Quote','Recent Announcements','Upcoming Events','My Projects & Programs','Recent Activity'],actions:['Create Announcement','Add News','Create Event','Upload Photos']},
 sk_admin:{title:'SK Admin',modules:[...sk,'SK Content Approvals'],widgets:['Tournament Overview','Recent SK Announcements','Upcoming SK Events','Ongoing Tournaments','Pending SK Content Approvals','Recent Activity'],actions:['Create SK Announcement','Create SK Event','Create Tournament','Manage Teams']},
 sk_official:{title:'SK Official',modules:['SK Announcements','SK Events','My SK Projects','Assigned Tournaments','Teams & Players','Match Scheduling','Submit Results','Photo Management','Video Management'],widgets:['My Submission Status','Recent SK Announcements','Upcoming SK Events','My Tournaments','Reminders','Recent Activity'],actions:['Create Announcement','Create Event','View My Submissions']},
 content_editor:{title:'Content Editor',modules:['Announcements','News & Updates','Events','Photo Management','Video Management'],widgets:['My Submission Status','Recent Announcements','Recent News & Updates','Upcoming Events I Created','Reminders','Recent Activity'],actions:['Create Announcement','Add News','Create Event','Upload Photo','Add Video Link']}
};
export function dashboardConfig(role:DashboardRole,assignedModules:string[]=[]){
 const c=config[role];const base=roleBase[role];
 const modules=role==='content_editor'?c.modules.filter(m=>assignedModules.includes(m)):c.modules;
 const link=(slug:string)=>slug?`${base}/${slug}`:base;
 const nav:NavEntry[]=[
  ...common.filter(x=>role.includes('official')||role==='content_editor'||x.label==='Dashboard').map(x=>({label:x.label,slug:x.slug,group:x.group,href:link(x.slug)})),
  ...modules.map(label=>{const slug=slugify(label);return {label,slug,group:'CONTENT MANAGEMENT',href:role==='super_admin'&&SUPER_CUSTOMIZATION[label]?SUPER_CUSTOMIZATION[label]:link(slug)}})
 ];
 return {...c,modules,base,nav}
}
