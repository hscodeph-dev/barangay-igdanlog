import 'server-only';import {createClient} from '@supabase/supabase-js';
export function adminDb(){const url=process.env.NEXT_PUBLIC_SUPABASE_URL;const secret=process.env.SUPABASE_SERVICE_ROLE_KEY;if(!url||!secret)throw new Error('Server-side Supabase configuration is incomplete');return createClient(url,secret,{auth:{persistSession:false,autoRefreshToken:false}})}
