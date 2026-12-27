import { router } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useState, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, TextInput, View } from 'react-native';

import { changeKycName, getKyc, saveKyc } from '@/data/api';
import { cleanDob, cleanPan, cleanPhone, formatDob } from '@/data/kyc';
import { useAsync } from '@/hooks/use-async';
import { useT, useTheme } from '@/hooks/ui';
import type { StringKey } from '@/i18n/strings';
import { radius } from '@/theme/colors';

import { PillButton, PrimaryButton } from './chrome';
import { EmptyState } from './content';
import { Txt } from './Txt';

/** Shows `children` once an admin has verified the reader's KYC details. The database refuses uploads before that. */
export function KycGate({ children }: { children: ReactNode }) {
  const { c } = useTheme();
  const t = useT();
  const { data: kyc, loading, refreshing, error, refresh } = useAsync(getKyc);
  const status = kyc?.status;
  if (error) return <EmptyState icon="alert-circle-outline" text={t('errorLoading')} />;
  if (loading) return <ActivityIndicator color={c.accent} style={{ padding: 32 }} />;
  if (status === 'approved') return children;
  if (status !== 'pending') return <KycForm rejected={status === 'rejected'} onDone={refresh} />;
  return (
    <View style={[styles.page, { alignItems: 'center', paddingTop: 32 }]}>
      <Ionicons name="checkmark-circle" size={56} color={c.chip} />
      <Txt size={20} weight="800" style={{ textAlign: 'center' }}>
        {t('kycThanksTitle')}
      </Txt>
      <Txt color="textMuted" style={{ textAlign: 'center' }}>
        {t('kycThanks')}
      </Txt>
      <NameForm name={kyc?.name ?? ''} onDone={refresh} />
      {refreshing ? (
        <ActivityIndicator color={c.accent} style={{ height: 36 }} />
      ) : (
        <PillButton icon="refresh" label={t('kycCheck')} onPress={() => void refresh()} />
      )}
    </View>
  );
}

/** Until an admin verifies the reader they can correct their name. `onDone` also finds out when that has just happened. */
function NameForm({ name, onDone }: { name: string; onDone: () => Promise<void> }) {
  const { c } = useTheme();
  const t = useT();
  const [value, setValue] = useState(name);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<StringKey | null>(null);
  const next = value.trim();

  const save = async () => {
    if (next.length < 2) return setResult('kycBadName');
    setBusy(true);
    setResult(null);
    try {
      await changeKycName(next);
      await onDone();
      setResult('kycNameSaved');
    } catch {
      setResult('reportFailed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={{ width: '100%', gap: 8, marginVertical: 8 }}>
      <Txt size={13} color="textMuted">
        {t('kycNameHint')}
      </Txt>
      <TextInput
        value={value}
        onChangeText={(x) => {
          setValue(x);
          setResult(null);
        }}
        maxLength={100}
        editable={!busy}
        autoComplete="name"
        placeholder={t('kycName')}
        placeholderTextColor={c.textFaint}
        accessibilityLabel={t('kycName')}
        style={[styles.input, { color: c.text, borderColor: c.border, backgroundColor: c.surface }]}
      />
      {result ? (
        <Txt size={13} color={result === 'kycNameSaved' ? 'textMuted' : 'danger'} accessibilityRole="alert">
          {t(result)}
        </Txt>
      ) : null}
      <PrimaryButton label={t('kycNameSave')} onPress={() => void save()} disabled={busy || !next || next === name} />
    </View>
  );
}

function KycForm({ rejected, onDone }: { rejected: boolean; onDone: () => Promise<void> }) {
  const { c } = useTheme();
  const t = useT();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [dob, setDob] = useState('');
  const [pan, setPan] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<StringKey | null>(null);

  const submit = async () => {
    const mobile = cleanPhone(phone);
    const born = cleanDob(dob);
    const id = cleanPan(pan);
    if (name.trim().length < 2) return setError('kycBadName');
    if (!mobile) return setError('kycBadPhone');
    if (!born) return setError('kycBadDob');
    if (!id) return setError('kycBadPan');
    setBusy(true);
    setError(null);
    try {
      await saveKyc({ name: name.trim(), phone: mobile, dob: born, pan: id });
      await onDone();
    } catch {
      setError('reportFailed');
      setBusy(false);
    }
  };

  const field = {
    placeholderTextColor: c.textFaint,
    editable: !busy,
    style: [styles.input, { color: c.text, borderColor: c.border, backgroundColor: c.surface }],
  };

  return (
    <View style={styles.page}>
      <Txt size={18} weight="800">
        {t('kycTitle')}
      </Txt>
      <Txt color={rejected ? 'danger' : 'textMuted'}>{t(rejected ? 'kycRejected' : 'kycIntro')}</Txt>
      <TextInput {...field} value={name} onChangeText={setName} maxLength={100} autoComplete="name" placeholder={t('kycName')} accessibilityLabel={t('kycName')} />
      <TextInput {...field} value={phone} onChangeText={setPhone} maxLength={16} keyboardType="phone-pad" autoComplete="tel" placeholder={t('kycPhone')} accessibilityLabel={t('kycPhone')} />
      <TextInput {...field} value={dob} onChangeText={(x) => setDob(formatDob(x))} keyboardType="number-pad" autoComplete="off" placeholder={t('kycDob')} accessibilityLabel={t('kycDob')} />
      <TextInput
        {...field}
        value={pan}
        onChangeText={setPan}
        maxLength={14}
        autoCapitalize="characters"
        autoCorrect={false}
        autoComplete="off"
        placeholder={t('kycPanNumber')}
        accessibilityLabel={t('kycPanNumber')}
      />
      <Txt size={12} color="textMuted">
        {t('kycConsent')}
      </Txt>
      <Pressable accessibilityRole="link" hitSlop={6} onPress={() => router.push({ pathname: '/legal/[doc]', params: { doc: 'privacy' } })}>
        <Txt size={13} weight="600" color="chip">
          {t('privacyPolicy')}
        </Txt>
      </Pressable>
      {error ? (
        <Txt size={13} color="danger" accessibilityRole="alert">
          {t(error)}
        </Txt>
      ) : null}
      {busy ? (
        <ActivityIndicator color={c.accent} style={{ height: 48 }} />
      ) : (
        <PrimaryButton label={t('kycSubmit')} onPress={() => void submit()} disabled={!name.trim() || !phone.trim() || !dob || !pan.trim()} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { padding: 16, gap: 12, width: '100%', maxWidth: 560, alignSelf: 'center' },
  input: { height: 48, borderRadius: radius.md, borderWidth: 1, paddingHorizontal: 14, fontSize: 16 },
});
