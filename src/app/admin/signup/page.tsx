import '@/styles/auth.css';import {AuthShell} from '@/components/auth/auth-shell';import {AuthForm} from '@/components/auth/auth-form';
export default function Page(){return <AuthShell title="Create an Account" subtitle="Register for authorized access to the administration portal."><AuthForm mode="signup"/></AuthShell>}
