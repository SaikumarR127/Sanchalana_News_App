// Optional reader accounts (email + password). Reading never needs an account.
//
// The same login page also lets staff in: type the shared admin username
// ("admin") or a staff email, and on the website the session is handed to the
// dashboard at /admin. Who counts as staff is decided by the database
// (an active row in `profiles`), not by this file.
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Platform } from 'react-native';

import { authClient, handSessionToDashboard, STAFF_USERNAME_DOMAIN } from '@/data/supabase';
import type { StringKey } from '@/i18n/strings';

export type Reader = { id: string; email: string; name: string };

type Result = { ok: boolean; error?: StringKey; detail?: string };

type Auth = {
  /** undefined while the saved session is being read. */
  reader: Reader | null | undefined;
  /** True after opening a password-reset link: show "set a new password". */
  recovering: boolean;
  /** Email or username. Staff are sent to the dashboard (web). */
  signIn: (identifier: string, password: string) => Promise<Result & { staff?: boolean }>;
  signUp: (email: string, password: string) => Promise<Result & { needsConfirm?: boolean }>;
  sendPasswordReset: (email: string) => Promise<Result>;
  setNewPassword: (password: string) => Promise<Result>;
  signOut: () => Promise<void>;
  /** Permanently deletes the reader's account (Play Store requirement). */
  deleteAccount: () => Promise<Result>;
};

const AuthContext = createContext<Auth | null>(null);

const ADMIN_URL = process.env.EXPO_PUBLIC_ADMIN_URL ?? '/admin';
const SITE_URL = process.env.EXPO_PUBLIC_SITE_URL ?? 'https://sanchalana-news-app.vercel.app';
/** This site's address: the page's own origin on web, the public site in the app. */
export const siteOrigin = () => (Platform.OS === 'web' ? window.location.origin : SITE_URL);

const toEmail = (identifier: string) => {
  const id = identifier.trim().toLowerCase();
  return id.includes('@') ? id : `${id}@${STAFF_USERNAME_DOMAIN}`;
};

function authError(message: string, code?: string): Result {
  const m = message.toLowerCase();
  if (code === 'invalid_credentials' || m.includes('invalid login')) return { ok: false, error: 'errLogin' };
  if (code === 'email_not_confirmed' || m.includes('not confirmed')) return { ok: false, error: 'errNotConfirmed' };
  if (code === 'weak_password' || m.includes('password should')) return { ok: false, error: 'errPassword' };
  if (code?.includes('rate_limit') || m.includes('rate limit')) return { ok: false, error: 'errRateLimit' };
  return { ok: false, error: 'errGeneric', detail: message };
}

const toReader = (u: any): Reader => ({
  id: u.id,
  email: u.email ?? '',
  name: u.user_metadata?.full_name ?? u.user_metadata?.name ?? (u.email ?? '').split('@')[0],
});

export function AuthProvider({ children }: { children: ReactNode }) {
  const [reader, setReader] = useState<Reader | null | undefined>(undefined);
  const [recovering, setRecovering] = useState(false);

  useEffect(() => {
    const { data } = authClient.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY') setRecovering(true);
      setReader(session ? toReader(session.user) : null);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  const value = useMemo<Auth>(
    () => ({
      reader,
      recovering,

      signIn: async (identifier, password) => {
        const { data, error } = await authClient.auth.signInWithPassword({ email: toEmail(identifier), password });
        if (error || !data.session) return authError(error?.message ?? 'No session', error?.code);

        // Staff (shared admin or an invited email)? The database answers: readers have no profile.
        const { data: profile } = await authClient
          .from('profiles')
          .select('id')
          .eq('id', data.user.id)
          .eq('active', true)
          .maybeSingle();
        if (!profile) return { ok: true };

        if (Platform.OS !== 'web') {
          // The dashboard is a website; staff accounts aren't used as reader accounts in the app.
          await authClient.auth.signOut({ scope: 'local' }).catch(() => undefined);
          return { ok: false, error: 'adminOnWeb' };
        }
        const handOff = await handSessionToDashboard(data.session.access_token, data.session.refresh_token);
        if (handOff) return authError(handOff.message);
        // Forget it as a reader session (without revoking it on the server: the dashboard now uses it).
        localStorage.removeItem('sanchalana-reader-auth');
        void authClient.rpc('log_sign_in');
        window.location.assign(ADMIN_URL);
        return { ok: true, staff: true };
      },

      signUp: async (email, password) => {
        if (password.length < 8) return { ok: false, error: 'errPassword' };
        const { data, error } = await authClient.auth.signUp({
          email: email.trim(),
          password,
          options: { emailRedirectTo: `${siteOrigin()}/profile` },
        });
        if (error) return authError(error.message, error.code);
        return { ok: true, needsConfirm: !data.session };
      },

      sendPasswordReset: async (email) => {
        const { error } = await authClient.auth.resetPasswordForEmail(email.trim(), {
          redirectTo: `${siteOrigin()}/sign-in`,
        });
        return error ? authError(error.message, error.code) : { ok: true };
      },

      setNewPassword: async (password) => {
        if (password.length < 8) return { ok: false, error: 'errPassword' };
        const { error } = await authClient.auth.updateUser({ password });
        if (error) return authError(error.message, error.code);
        setRecovering(false);
        return { ok: true };
      },

      signOut: async () => {
        await authClient.auth.signOut({ scope: 'local' }).catch(() => undefined);
        setReader(null);
      },

      deleteAccount: async () => {
        const { error } = await authClient.rpc('delete_my_account');
        if (error) return { ok: false, error: 'deleteFailed', detail: error.message };
        await authClient.auth.signOut({ scope: 'local' }).catch(() => undefined);
        setReader(null);
        return { ok: true };
      },
    }),
    [reader, recovering],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const a = useContext(AuthContext);
  if (!a) throw new Error('useAuth must be used inside AuthProvider');
  return a;
}
