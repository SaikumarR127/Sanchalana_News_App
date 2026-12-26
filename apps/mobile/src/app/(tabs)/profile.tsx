import Ionicons from '@expo/vector-icons/Ionicons';
import Constants from 'expo-constants';
import { router } from 'expo-router';
import { Alert, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { AppHeader } from '@/components/AppHeader';
import { PrimaryButton, SettingsRow } from '@/components/chrome';
import { Txt } from '@/components/Txt';
import { useT, useTheme } from '@/hooks/ui';
import { useAlerts } from '@/state/alerts';
import { useAppState } from '@/state/app-state';
import { useAuth } from '@/state/auth';
import { radius } from '@/theme/colors';

function confirm(title: string, body: string, confirmLabel: string, cancelLabel: string, onConfirm: () => void) {
  if (Platform.OS === 'web') {
    if (window.confirm(`${title}\n\n${body}`)) onConfirm();
    return;
  }
  Alert.alert(title, body, [
    { text: cancelLabel, style: 'cancel' },
    { text: confirmLabel, style: 'destructive', onPress: onConfirm },
  ]);
}

function notify(message: string) {
  if (Platform.OS === 'web') window.alert(message);
  else Alert.alert(message);
}

export default function ProfileScreen() {
  const { c } = useTheme();
  const t = useT();
  const { language, set, alertsEnabled, saved, clearLocalData } = useAppState();
  const { enableAlerts, disableAlerts } = useAlerts();
  const { reader, signOut, deleteAccount } = useAuth();
  const version = Constants.expoConfig?.version ?? '1.0.0';

  // Signed in: deletes the Supabase account, then this phone's data. Guest: this phone's data only.
  const onDelete = () =>
    confirm(
      t('deleteConfirmTitle'),
      reader ? t('deleteConfirmBody') : t('deleteGuestBody'),
      t('delete'),
      t('cancel'),
      async () => {
        if (reader) {
          const res = await deleteAccount();
          if (!res.ok) return notify(t('deleteFailed'));
        }
        await clearLocalData();
        notify(reader ? t('accountDeleted') : t('cleared'));
      },
    );

  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <AppHeader />
      <ScrollView contentContainerStyle={{ paddingBottom: 32 }}>
        <View style={styles.profile}>
          <View style={[styles.avatar, { backgroundColor: c.surfaceAlt }]}>
            <Ionicons name="person" size={26} color={reader ? c.chip : c.textFaint} />
          </View>
          <View style={{ flex: 1 }}>
            <Txt size={16} weight="700" numberOfLines={1}>
              {reader ? reader.name : t('guest')}
            </Txt>
            <Txt size={12} color="textMuted" numberOfLines={1}>
              {reader ? reader.email : t('signInToSync')}
            </Txt>
          </View>
        </View>
        <View style={{ paddingHorizontal: 16, marginBottom: 8 }}>
          {reader ? (
            <SettingsRow label={t('signOut')} onPress={() => void signOut()} />
          ) : reader === null ? (
            <PrimaryButton label={t('signIn')} onPress={() => router.push('/sign-in')} />
          ) : null}
        </View>

        <SettingsRow
          label={t('breakingAlerts')}
          toggle={{ value: alertsEnabled, onChange: (v) => (v ? enableAlerts() : disableAlerts()) }}
        />
        <SettingsRow
          label={t('language')}
          onPress={() => set({ language: language === 'kn' ? 'en' : 'kn' })}
          value={
            <View style={styles.langToggle}>
              {(['kn', 'en'] as const).map((l) => (
                <Pressable
                  key={l}
                  onPress={() => set({ language: l })}
                  style={[styles.langOpt, language === l && { backgroundColor: c.chip }]}>
                  <Txt size={12} weight="700" fixed color={language === l ? 'chipText' : 'textMuted'}>
                    {l === 'kn' ? 'ಕನ್ನಡ' : 'English'}
                  </Txt>
                </Pressable>
              ))}
            </View>
          }
        />
        <SettingsRow
          label={t('savedItems')}
          chevron
          value={
            saved.length ? (
              <Txt size={12} color="textMuted" fixed>
                {saved.length}
              </Txt>
            ) : null
          }
          onPress={() => router.push('/saved')}
        />
        <SettingsRow label={t('sendYourVideo')} chevron onPress={() => router.push('/record')} />
        <SettingsRow label={t('textAndTheme')} chevron onPress={() => router.push('/display')} />
        <SettingsRow
          label={t('privacyPolicy')}
          chevron
          onPress={() => router.push({ pathname: '/legal/[doc]', params: { doc: 'privacy' } })}
        />
        <SettingsRow
          label={t('terms')}
          chevron
          onPress={() => router.push({ pathname: '/legal/[doc]', params: { doc: 'terms' } })}
        />
        <SettingsRow label={t('deleteAccount')} danger onPress={onDelete} />

        <Txt size={12} color="textFaint" style={{ padding: 16 }} fixed>
          {t('version')} {version}
        </Txt>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  profile: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16 },
  avatar: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
  langToggle: { flexDirection: 'row', borderRadius: radius.pill, overflow: 'hidden', gap: 2 },
  langOpt: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: radius.pill },
});
