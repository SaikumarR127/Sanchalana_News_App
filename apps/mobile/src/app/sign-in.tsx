import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BrandMark } from '@/components/BrandMark';
import { PrimaryButton } from '@/components/chrome';
import { Txt } from '@/components/Txt';
import { useT, useTheme } from '@/hooks/ui';
import type { StringKey } from '@/i18n/strings';
import { useAuth } from '@/state/auth';
import { radius } from '@/theme/colors';

type Mode = 'signIn' | 'signUp' | 'reset';

// The one login page for everyone. Readers log in (optional) and stay on the
// news; the shared admin username, or any staff email, opens the dashboard.
export default function SignInScreen() {
  const { c } = useTheme();
  const t = useT();
  const insets = useSafeAreaInsets();
  const { reader, recovering, signIn, signUp, sendPasswordReset, setNewPassword } = useAuth();
  const [mode, setMode] = useState<Mode>('signIn');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState<{ kind: 'confirm' | 'reset'; email: string } | null>(null);
  const [done, setDone] = useState(false);

  // Logged in as a reader: back to where they came from.
  useEffect(() => {
    if (reader && !recovering) {
      if (router.canGoBack()) router.back();
      else router.replace('/profile');
    }
  }, [reader, recovering]);

  const go = (m: Mode) => {
    setMode(m);
    setError('');
  };
  const fail = (key?: StringKey) => setError(t(key ?? 'errGeneric'));

  const submit = async () => {
    setBusy(true);
    setError('');
    try {
      if (recovering) {
        const res = await setNewPassword(password);
        if (!res.ok) return fail(res.error);
        setPassword('');
        setDone(true);
        return;
      }
      if (mode === 'signIn') {
        const res = await signIn(identifier, password);
        if (!res.ok) return fail(res.error);
        // Readers are taken back by the effect above; staff are leaving for /admin.
        setPassword('');
        if (res.staff) setIdentifier('');
      } else if (mode === 'signUp') {
        const res = await signUp(identifier, password);
        if (!res.ok) return fail(res.error);
        setPassword('');
        if (res.needsConfirm) setSent({ kind: 'confirm', email: identifier.trim() });
      } else {
        const res = await sendPasswordReset(identifier);
        if (!res.ok) return fail(res.error);
        setSent({ kind: 'reset', email: identifier.trim() });
      }
    } finally {
      setBusy(false);
    }
  };

  const inputStyle = [styles.input, { color: c.text, borderColor: c.border, backgroundColor: c.surface }];

  let body: ReactNode;
  if (done) {
    body = (
      <>
        <Ionicons name="checkmark-circle" size={48} color={c.chip} />
        <Txt style={{ textAlign: 'center' }}>{t('passwordUpdated')}</Txt>
        <View style={styles.stretch}>
          <PrimaryButton label={t('backToSignIn')} onPress={() => router.replace('/profile')} />
        </View>
      </>
    );
  } else if (sent) {
    body = (
      <>
        <Ionicons name="mail-unread-outline" size={48} color={c.chip} />
        <Txt size={20} weight="800">
          {t('checkEmailTitle')}
        </Txt>
        <Txt color="textMuted" style={{ textAlign: 'center' }}>
          {t(sent.kind === 'confirm' ? 'checkEmailConfirm' : 'checkEmailReset')}
        </Txt>
        <Txt weight="700">{sent.email}</Txt>
        <LinkText
          onPress={() => {
            setSent(null);
            go('signIn');
          }}>
          {t('backToSignIn')}
        </LinkText>
      </>
    );
  } else {
    const title = recovering
      ? t('newPasswordTitle')
      : mode === 'signUp'
        ? t('createAccount')
        : mode === 'reset'
          ? t('forgotPassword')
          : t('signInTitle');
    const help = recovering ? t('passwordHint') : mode === 'signUp' ? t('createAccountBody') : mode === 'reset' ? t('resetBody') : t('signInBody');
    const showPassword = recovering || mode !== 'reset';
    body = (
      <>
        <BrandMark size={112} full />
        <Txt size={22} weight="800">
          {title}
        </Txt>
        <Txt color="textMuted" style={{ textAlign: 'center' }}>
          {help}
        </Txt>
        <View style={[styles.stretch, { gap: 10, marginTop: 8 }]}>
          {!recovering ? (
            <TextInput
              value={identifier}
              onChangeText={setIdentifier}
              placeholder={mode === 'signIn' ? t('emailOrUsername') : t('email')}
              placeholderTextColor={c.textFaint}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType={mode === 'signIn' ? 'default' : 'email-address'}
              autoComplete={mode === 'signIn' ? 'username' : 'email'}
              accessibilityLabel={mode === 'signIn' ? t('emailOrUsername') : t('email')}
              style={inputStyle}
            />
          ) : null}
          {showPassword ? (
            <View>
              <TextInput
                value={password}
                onChangeText={setPassword}
                placeholder={recovering ? t('newPassword') : t('password')}
                placeholderTextColor={c.textFaint}
                secureTextEntry={!visible}
                autoCapitalize="none"
                // While visible it is an ordinary text box: keep keyboards and spell checkers away from it.
                autoCorrect={false}
                spellCheck={false}
                autoComplete={mode === 'signIn' && !recovering ? 'current-password' : 'new-password'}
                accessibilityLabel={recovering ? t('newPassword') : t('password')}
                onSubmitEditing={submit}
                style={[inputStyle, { paddingRight: 48 }]}
              />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t(visible ? 'passwordHide' : 'passwordShow')}
                onPress={() => setVisible(!visible)}
                style={styles.eye}>
                <Ionicons name={visible ? 'eye-off-outline' : 'eye-outline'} size={20} color={c.textMuted} />
              </Pressable>
            </View>
          ) : null}
          {error ? (
            <Txt size={13} color="accent" style={{ textAlign: 'center' }}>
              {error}
            </Txt>
          ) : null}
          {busy ? (
            <ActivityIndicator color={c.accent} style={{ height: 48 }} />
          ) : (
            <PrimaryButton
              label={
                recovering ? t('save') : mode === 'signIn' ? t('signIn') : mode === 'signUp' ? t('createAccount') : t('sendResetLink')
              }
              onPress={submit}
              disabled={!(recovering || identifier.trim()) || (showPassword && !password)}
            />
          )}
        </View>
        {!recovering ? (
          <View style={{ alignItems: 'center', gap: 10, marginTop: 6 }}>
            {mode === 'signIn' ? (
              <>
                <LinkText onPress={() => go('reset')}>{t('forgotPassword')}</LinkText>
                <LinkText onPress={() => go('signUp')}>{t('noAccount')}</LinkText>
              </>
            ) : (
              <LinkText onPress={() => go('signIn')}>{mode === 'signUp' ? t('haveAccount') : t('backToSignIn')}</LinkText>
            )}
          </View>
        ) : null}
      </>
    );
  }

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={[styles.wrap, { backgroundColor: c.background, paddingTop: insets.top + 12 }]}>
      <Pressable
        style={styles.close}
        hitSlop={10}
        onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
        accessibilityLabel={t('cancel')}>
        <Ionicons name="close" size={24} color={c.text} />
      </Pressable>
      <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
        {body}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function LinkText({ onPress, children }: { onPress: () => void; children: ReactNode }) {
  return (
    <Pressable accessibilityRole="link" onPress={onPress} hitSlop={6}>
      <Txt size={14} weight="600" color="chip">
        {children}
      </Txt>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, paddingHorizontal: 24 },
  close: { alignSelf: 'flex-end', padding: 4 },
  body: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', gap: 10, paddingBottom: 60 },
  stretch: { alignSelf: 'stretch' },
  eye: { position: 'absolute', right: 0, top: 0, width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  input: { height: 48, borderWidth: 1, borderRadius: radius.md, paddingHorizontal: 14, fontSize: 16 },
});
