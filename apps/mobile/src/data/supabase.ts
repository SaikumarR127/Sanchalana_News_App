import 'react-native-url-polyfill/auto';

import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import { Platform } from 'react-native';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.EXPO_PUBLIC_SUPABASE_KEY;

if (!url || !key) {
  throw new Error('Missing EXPO_PUBLIC_SUPABASE_URL / EXPO_PUBLIC_SUPABASE_KEY (see apps/mobile/.env.example)');
}

/**
 * Content reads (api.ts). Always the public (anon) role, signed in or not:
 * readers see exactly what row level security allows the public to see.
 */
export const supabase = createClient(url, key, {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
});

/** Usernames (no "@") are signed in as <username>@this domain. The shared
 * admin account is created in Supabase as admin@sanchalana-news.vercel.app.
 * No mail is ever sent to these addresses. */
export const STAFF_USERNAME_DOMAIN = 'sanchalana-news.vercel.app';

/** The dashboard's localStorage key (apps/admin/src/lib/supabase.ts). */
export const ADMIN_STORAGE_KEY = 'sanchalana-admin-auth';

/**
 * The reader's own account (sign in, sign up, delete account). Its session is
 * kept under its own key: the admin dashboard on the same domain uses another.
 */
export const authClient = createClient(url, key, {
  auth: {
    storageKey: 'sanchalana-reader-auth',
    storage: Platform.OS === 'web' ? undefined : AsyncStorage,
    // Email links carry the session in #access_token=…, so they work in any browser.
    // 'pkce' only works in the browser that asked for the email (e.g. not on your phone).
    flowType: 'implicit',
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: Platform.OS === 'web',
  },
});

/** Web only: stores a staff session where the dashboard (/admin) looks for it. */
export async function handSessionToDashboard(accessToken: string, refreshToken: string) {
  const admin = createClient(url!, key!, {
    auth: { storageKey: ADMIN_STORAGE_KEY, persistSession: true, autoRefreshToken: false, detectSessionInUrl: false },
  });
  const { error } = await admin.auth.setSession({ access_token: accessToken, refresh_token: refreshToken });
  return error;
}
