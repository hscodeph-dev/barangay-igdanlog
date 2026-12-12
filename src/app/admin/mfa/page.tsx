import {createClient} from '@/lib/supabase/server';import {redirect} from 'next/navigation';import {MfaForm} from '@/components/mfa-form';
export default async function Page(){
 const client=await createClient();
 const {data:{user}}=await client.auth.getUser();
 if(!user)redirect('/admin/login');
 // These three lookups do not depend on each other, so run them together.
 const [{data:profile},{data:rows},{data:factors}]=await Promise.all([
  client.from('profiles').select('account_status').eq('id',user.id).maybeSingle(),
  client.from('user_roles').select('roles(name)').eq('user_id',user.id),
  client.auth.mfa.listFactors()
 ]);
 const isAdmin=(rows||[]).some(row=>(row.roles as unknown as {name:string}|null)?.name==='super_admin');
 if(profile?.account_status!=='active'||!isAdmin)redirect('/admin/pending');
 const enrolled=factors?.totp.find(f=>f.status==='verified');
 return <MfaForm factorId={enrolled?.id}/>;
}
