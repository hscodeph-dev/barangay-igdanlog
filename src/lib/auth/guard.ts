import {redirect} from 'next/navigation';
import {createClient} from '@/lib/supabase/server';
export const homeByRole:Record<string,string>={super_admin:'/admin/dashboard',barangay_admin:'/admin/barangay',barangay_official:'/admin/barangay-official',sk_admin:'/admin/sk',sk_official:'/admin/sk-official',content_editor:'/admin/editor'};
export async function requireApprovedUser(allowed:string[]){
 const client=await createClient();
 const {data:{user},error}=await client.auth.getUser();
 if(error||!user)redirect('/admin/login');
 if(!user.email_confirmed_at)redirect('/admin/pending');
 const [{data:profile},{data:rows}]=await Promise.all([client.from('profiles').select('account_status').eq('id',user.id).maybeSingle(),client.from('user_roles').select('roles(name)').eq('user_id',user.id)]);
 if(profile?.account_status!=='active')redirect('/admin/pending');
 const roles=(rows||[]).flatMap(row=>{const role=row.roles as unknown as {name:string}|null;return role?[role.name]:[];});
 if(!allowed.some(role=>roles.includes(role)))redirect('/admin/pending');
 if(roles.includes('super_admin')){const {data}=await client.auth.mfa.getAuthenticatorAssuranceLevel();if(data?.currentLevel!=='aal2')redirect('/admin/mfa');}
 return {client,user,roles};
}
