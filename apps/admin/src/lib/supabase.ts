import { createClient } from '@supabase/supabase-js';

import { BASE_PATH } from './base-path';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_KEY;

if (!url || !key) {
  throw new Error('Missing NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_KEY (see apps/admin/.env.example)');
}

/** Where the staff session is kept in localStorage. The viewer app shares this
 * domain and keeps its reader session under a different key, so signing in on
 * one never signs you in on the other. */
export const AUTH_STORAGE_KEY = 'sanchalana-admin-auth';

// The dashboard renders only in the browser (see ClientRoot), so one client is enough.
export const supabase = createClient(url, key, {
  auth: {
    storageKey: AUTH_STORAGE_KEY,
    // Email links carry the session in #access_token=…, so they work in any browser.
    // 'pkce' only works in the browser that asked for the email (e.g. not on your phone).
    flowType: 'implicit',
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
});

/** Calls this app's own server (src/app/api) as the signed-in staff member. */
export async function staffFetch(path: string, init?: RequestInit) {
  const { data } = await supabase.auth.getSession();
  const res = await fetch(`${BASE_PATH}/api${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${data.session?.access_token ?? ''}` },
  });
  if (!res.ok) throw new Error(((await res.json().catch(() => null)) as { error?: string } | null)?.error ?? `HTTP ${res.status}`);
  return res;
}
