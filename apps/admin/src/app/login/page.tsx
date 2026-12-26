'use client';

import { Eye, EyeOff, MailCheck, ShieldAlert } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useState, type FormEvent, type ReactNode } from 'react';

import { BrandMark } from '@/components/BrandMark';
import { LanguageToggle } from '@/components/LanguageToggle';
import { useToast } from '@/components/toast';
import { Button, Field, FullPageLoader, Input } from '@/components/ui';
import { useT } from '@/lib/i18n';
import { useStore } from '@/lib/store';

type Mode = 'signIn' | 'signUp' | 'reset';

// Staff sign-in with Supabase Auth (email + password). Only people an admin
// invited get a staff profile, and only after confirming their email address.
export default function LoginPage() {
  const { status, email: signedInEmail, signIn, signUp, sendPasswordReset, setNewPassword, signOut } = useStore();
  const t = useT();
  const toast = useToast();
  const router = useRouter();
  const [mode, setMode] = useState<Mode>('signIn');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [sentTo, setSentTo] = useState<{ email: string; kind: 'confirm' | 'reset' } | null>(null);

  useEffect(() => {
    if (status === 'ready') router.replace('/');
  }, [status, router]);

  // Next.js keeps this page (and its state) hidden in memory after you leave it,
  // so the typed email and password are cleared as soon as they have been used.
  const clearForm = () => {
    setEmail('');
    setPassword('');
    setVisible(false);
  };

  const switchMode = (m: Mode) => {
    setMode(m);
    setError('');
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      if (status === 'recovery') {
        const res = await setNewPassword(password);
        if (!res.ok) return setError(t(res.error ?? 'errGeneric', { msg: res.detail ?? '' }));
        toast(t('tPasswordSet'));
        clearForm();
        return;
      }
      if (mode === 'signIn') {
        const res = await signIn(email, password);
        if (!res.ok) setError(t(res.error ?? 'errGeneric', { msg: res.detail ?? '' }));
        else clearForm();
      } else if (mode === 'signUp') {
        const res = await signUp(email, password);
        if (!res.ok) setError(t(res.error ?? 'errGeneric', { msg: res.detail ?? '' }));
        else {
          if (res.needsConfirm) setSentTo({ email: email.trim(), kind: 'confirm' });
          clearForm();
        }
      } else {
        const res = await sendPasswordReset(email);
        if (!res.ok) setError(t(res.error ?? 'errGeneric', { msg: res.detail ?? '' }));
        else setSentTo({ email: email.trim(), kind: 'reset' });
      }
    } finally {
      setBusy(false);
    }
  };

  if (status === 'loading' || status === 'ready') return <FullPageLoader />;

  let content: ReactNode;
  if (status === 'notStaff') {
    content = (
      <Notice icon={<ShieldAlert className="size-8 text-amber-600" />} title={t('notStaffTitle')}>
        <p>{t('notStaffBody', { email: signedInEmail ?? '' })}</p>
        <Button className="mt-4" onClick={signOut}>
          {t('useOtherAccount')}
        </Button>
      </Notice>
    );
  } else if (sentTo) {
    content = (
      <Notice icon={<MailCheck className="size-8 text-accent" />} title={t('checkEmailTitle')}>
        <p>{t(sentTo.kind === 'confirm' ? 'checkEmailConfirm' : 'checkEmailReset', { email: sentTo.email })}</p>
        <Button
          className="mt-4"
          onClick={() => {
            setSentTo(null);
            switchMode('signIn');
          }}
        >
          {t('backToSignIn')}
        </Button>
      </Notice>
    );
  } else {
    const recovery = status === 'recovery';
    const title = recovery
      ? t('newPasswordTitle')
      : mode === 'signUp'
        ? t('createAccount')
        : mode === 'reset'
          ? t('forgotPassword')
          : t('signInTitle');
    content = (
      <form onSubmit={submit} className="mt-6 flex flex-col gap-4">
        <h2 className="text-base font-semibold">{title}</h2>
        {mode === 'signUp' && !recovery ? <p className="-mt-2 text-xs text-zinc-500">{t('createAccountHelp')}</p> : null}
        {!recovery ? (
          <Field label={mode === 'signIn' ? t('emailOrUsername') : t('email')}>
            <Input
              type={mode === 'signIn' ? 'text' : 'email'}
              autoCapitalize="none"
              autoComplete={mode === 'signIn' ? 'username' : 'email'}
              required
              autoFocus
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </Field>
        ) : null}
        {mode !== 'reset' || recovery ? (
          <Field
            label={recovery ? t('newPassword') : t('password')}
            hint={mode === 'signUp' || recovery ? t('passwordHint') : undefined}
          >
            <span className="relative">
              <Input
                className="pr-10"
                type={visible ? 'text' : 'password'}
                aria-label={recovery ? t('newPassword') : t('password')}
                // While visible it is an ordinary text box: keep keyboards and spell checkers away from it.
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                autoComplete={mode === 'signIn' && !recovery ? 'current-password' : 'new-password'}
                required
                minLength={mode === 'signIn' && !recovery ? undefined : 8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <button
                type="button"
                aria-label={t(visible ? 'passwordHide' : 'passwordShow')}
                onClick={() => setVisible(!visible)}
                className="absolute inset-y-0 right-0 flex w-10 items-center justify-center rounded-lg text-zinc-500 hover:text-ink"
              >
                {visible ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
              </button>
            </span>
          </Field>
        ) : null}
        {error ? (
          <p role="alert" className="text-sm text-red-700">
            {error}
          </p>
        ) : null}
        <Button type="submit" variant="primary" disabled={busy}>
          {recovery
            ? t('save')
            : mode === 'signIn'
              ? t('signIn')
              : mode === 'signUp'
                ? t('createAccount')
                : t('sendResetLink')}
        </Button>
        {!recovery ? (
          <div className="flex flex-col items-start gap-1.5 text-sm">
            {mode === 'signIn' ? (
              <>
                <LinkButton onClick={() => switchMode('reset')}>{t('forgotPassword')}</LinkButton>
                <LinkButton onClick={() => switchMode('signUp')}>{t('needAccount')}</LinkButton>
              </>
            ) : (
              <LinkButton onClick={() => switchMode('signIn')}>
                {mode === 'signUp' ? t('haveAccount') : t('backToSignIn')}
              </LinkButton>
            )}
          </div>
        ) : null}
      </form>
    );
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center bg-sidebar p-4">
      <div className="absolute top-4 right-4">
        <LanguageToggle dark />
      </div>
      <div className="w-full max-w-md rounded-2xl bg-white p-7 shadow-xl">
        <div className="flex items-center gap-3">
          <BrandMark size={40} />
          <div>
            <h1 className="text-lg font-bold">{t('appName')}</h1>
            <p className="text-sm text-zinc-500">{t('adminDashboard')}</p>
          </div>
        </div>
        {content}
      </div>
    </div>
  );
}

function Notice({ icon, title, children }: { icon: ReactNode; title: string; children: ReactNode }) {
  return (
    <div className="mt-6 flex flex-col items-start gap-2 text-sm text-zinc-600">
      {icon}
      <h2 className="text-base font-semibold text-zinc-900">{title}</h2>
      {children}
    </div>
  );
}

function LinkButton({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" onClick={onClick} className="font-medium text-accent hover:underline">
      {children}
    </button>
  );
}
