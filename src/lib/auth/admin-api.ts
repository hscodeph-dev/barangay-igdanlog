import { createClient as createSupabaseClient } from '@supabase/supabase-js';

// SERVER ONLY. The service-role key is used for exactly two things: sending an invitation to a
// new login account, and deleting a login account. Callers must run the database checks first
// (admin_assert_super, admin_assert_can_delete). Never import this file from a client component.
export function adminAuthClient() {
  if (typeof window !== 'undefined') throw new Error('Server only');
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error('Service configuration is missing');
  return createSupabaseClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}
