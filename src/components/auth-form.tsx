"use client";
import {useState,useTransition} from 'react';import {useRouter} from 'next/navigation';import Link from 'next/link';import {signIn,signUp,postLoginDestination} from '@/app/admin/actions';
export function AuthForm({mode}:{mode:'login'|'signup'}){
 const [error,setError]=useState('');const [message,setMessage]=useState('');const [busy,start]=useTransition();const router=useRouter();
 return <form onSubmit={e=>{e.preventDefault();setError('');const data=new FormData(e.currentTarget);start(async()=>{try{const result=mode==='login'?await signIn(data):await signUp(data);if(result.error)setError(result.error);else if(mode==='login')router.replace(await postLoginDestination());else setMessage('Registration received. Verify your email and wait for approval.');}catch{setError('Service unavailable. Check Supabase settings.');}});}} style={{maxWidth:440,margin:'50px auto',padding:24,display:'grid',gap:14,border:'1px solid #ddd',borderRadius:10}}>
 <h1>{mode==='login'?'Welcome Back!':'Create an Account'}</h1><p>Barangay Igdanlog</p>
 {mode==='signup'&&<><label htmlFor="full_name">Full name</label><input id="full_name" name="full_name" required minLength={2} maxLength={120}/></>}
 <label htmlFor="email">Email address</label><input id="email" name="email" type="email" required/>
 {mode==='signup'&&<><label htmlFor="requested_role">Requested role</label><select id="requested_role" name="requested_role" required><option value="">Select a role</option>{['barangay_admin','barangay_official','sk_admin','sk_official','content_editor'].map(r=><option value={r} key={r}>{r.replaceAll('_',' ')}</option>)}</select></>}
 <label htmlFor="password">Password</label><input id="password" name="password" type="password" required minLength={mode==='signup'?12:1} autoComplete={mode==='login'?'current-password':'new-password'}/>
 {error&&<p role="alert" style={{color:'darkred'}}>{error}</p>}{message&&<p role="status">{message}</p>}
 <button disabled={busy} type="submit">{busy?'Please wait...':mode==='login'?'Log In':'Request Account'}</button>
 <Link href={mode==='login'?'/admin/signup':'/admin/login'}>{mode==='login'?'Request an account':'Back to login'}</Link></form>;
}
