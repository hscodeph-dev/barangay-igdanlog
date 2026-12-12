"use server";
import {redirect} from 'next/navigation';
import {createClient} from '@/lib/supabase/server';
import {homeByRole} from '@/lib/auth/guard';
const allowed=['barangay_admin','barangay_official','sk_admin','sk_official','content_editor'];
export async function signIn(form:FormData){
 const email=String(form.get('email')||'').trim();const password=String(form.get('password')||'');
 if(!email.includes('@')||!password)return {error:'Enter a valid email and password.'};
 const client=await createClient();const {error}=await client.auth.signInWithPassword({email,password});
 return error?{error:'Unable to sign in. Verify your email and credentials.'}:{success:true};
}
export async function signUp(form:FormData){
 const full_name=String(form.get('full_name')||'').trim();const email=String(form.get('email')||'').trim();const password=String(form.get('password')||'');const requested_role=String(form.get('requested_role')||'');
 if(full_name.length<2||full_name.length>120||!email.includes('@')||password.length<12||!allowed.includes(requested_role))return {error:'Check your details; use a password of at least 12 characters.'};
 const client=await createClient();const {error}=await client.auth.signUp({email,password,options:{data:{full_name,requested_role}}});
 return error?{error:'Registration unavailable.'}:{success:true};
}
export async function signOut(){const client=await createClient();await client.auth.signOut();redirect('/admin/login');}
export async function postLoginDestination(){
 const client=await createClient();const {data:{user}}=await client.auth.getUser();if(!user)return '/admin/login';
 if(!user.email_confirmed_at)return '/admin/pending';
 const [{data:profile},{data:rows}]=await Promise.all([client.from('profiles').select('account_status').eq('id',user.id).maybeSingle(),client.from('user_roles').select('roles(name)').eq('user_id',user.id)]);if(profile?.account_status!=='active')return '/admin/pending';
 const roles=(rows||[]).flatMap(row=>{const role=row.roles as unknown as {name:string}|null;return role?[role.name]:[];});
 const role=Object.keys(homeByRole).find(r=>roles.includes(r));if(!role)return '/admin/pending';
 if(role==='super_admin'){const {data}=await client.auth.mfa.getAuthenticatorAssuranceLevel();if(data?.currentLevel!=='aal2')return '/admin/mfa';}
 return homeByRole[role];
}
