import {requireApprovedUser} from '@/lib/auth/guard';import {signOut} from '../actions';
export default async function Page(){const {user}=await requireApprovedUser(['sk_admin']);return <main style={{maxWidth:850,margin:'60px auto'}}><h1>Sk Admin</h1><p>Phase 2 protected route. Dashboard UI comes in Phase 15.</p><p>{user.email}</p><form action={signOut}><button>Sign out</button></form></main>;}
