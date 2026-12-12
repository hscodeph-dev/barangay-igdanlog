'use server';
import {createClient} from '@supabase/supabase-js';
export type ContactResult={ok:boolean;message:string};
export async function submitContact(form:FormData):Promise<ContactResult>{
 const name=String(form.get('name')||'').trim(),email=String(form.get('email')||'').trim(),phone=String(form.get('phone')||'').trim(),subject=String(form.get('subject')||'').trim(),message=String(form.get('message')||'').trim(),website=String(form.get('website')||'');
 if(website)return {ok:true,message:'Thank you for contacting us.'};
 if(name.length<2||name.length>120||!(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))||email.length>254||phone.length>35||subject.length<3||subject.length>120||message.length<10||message.length>4000)return {ok:false,message:'Please check the required fields and message length.'};
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;if(!url||!key)return {ok:false,message:'The contact service is not configured.'};
 try{const db=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});const {error}=await db.rpc('submit_contact_inquiry',{p_name:name,p_email:email,p_phone:phone,p_subject:subject,p_message:message});if(error)return {ok:false,message:'Unable to send your message. Please try again later or contact the Barangay Hall.'};return {ok:true,message:'Your message was received. Thank you for contacting Barangay Igdanlog.'}}catch{return {ok:false,message:'Contact service unavailable. Please try again later.'}}
}
