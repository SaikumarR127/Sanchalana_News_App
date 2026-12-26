import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useIsWide, useT, useTheme } from '@/hooks/ui';
import { useAppState } from '@/state/app-state';
import { useAuth } from '@/state/auth';
import { useNotifications } from '@/state/notifications';

import { BrandMark } from './BrandMark';
import { Txt } from './Txt';

export function AppHeader() {
  const { c } = useTheme();
  const t = useT();
  const insets = useSafeAreaInsets();
  const { unreadCount } = useNotifications();
  const wide = useIsWide();

  return (
    <View
      style={[
        styles.bar,
        { paddingTop: insets.top + 8, backgroundColor: c.surface, borderBottomColor: c.border },
      ]}>
      <View style={styles.brand}>
        <BrandMark size={30} />
        <Txt size={16} weight="700" fixed lines={1} style={{ flexShrink: 1 }}>
          {t('appName')}
        </Txt>
      </View>
      <View style={styles.actions}>
        {/* Phones follow the wireframe (logo, title, bell); language and login live in Profile there. */}
        {wide ? (
          <>
            <LanguageToggle />
            <AccountButton />
          </>
        ) : null}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('notifications')}
          hitSlop={8}
          onPress={() => router.push('/notifications')}
          style={[styles.bell, { backgroundColor: c.surfaceAlt }]}>
          <Ionicons name="notifications" size={18} color="#F5B301" />
          {unreadCount > 0 ? (
            <View style={[styles.badge, { backgroundColor: c.accent, borderColor: c.surface }]}>
              <Txt size={10} weight="700" color="accentText" fixed>
                {unreadCount > 9 ? '9+' : unreadCount}
              </Txt>
            </View>
          ) : null}
        </Pressable>
      </View>
    </View>
  );
}

/** Login (signed out) or the reader's profile (signed in). The same login page also opens the admin dashboard. */
function AccountButton() {
  const { c } = useTheme();
  const t = useT();
  const { reader } = useAuth();
  if (reader === undefined) return null;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={reader ? t('tabProfile') : t('login')}
      hitSlop={8}
      onPress={() => router.push(reader ? '/profile' : '/sign-in')}
      style={[styles.bell, { backgroundColor: c.surfaceAlt }]}>
      <Ionicons name={reader ? 'person' : 'log-in-outline'} size={18} color={reader ? c.chip : c.text} />
    </Pressable>
  );
}

/** Compact ಕ | EN switch. */
function LanguageToggle() {
  const { c } = useTheme();
  const { language, set } = useAppState();
  const next = language === 'kn' ? 'en' : 'kn';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={language === 'kn' ? 'Language: Kannada. Switch to English' : 'Language: English. Switch to Kannada'}
      hitSlop={6}
      onPress={() => set({ language: next })}
      style={[styles.lang, { backgroundColor: c.surfaceAlt, borderColor: c.border }]}>
      {(['kn', 'en'] as const).map((l) => (
        <View key={l} style={[styles.langOpt, language === l && { backgroundColor: c.chip }]}>
          <Txt size={12} weight="800" fixed color={language === l ? 'chipText' : 'textMuted'}>
            {l === 'kn' ? 'ಕ' : 'EN'}
          </Txt>
        </View>
      ))}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingBottom: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 10, flexShrink: 1 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  lang: { flexDirection: 'row', padding: 3, borderRadius: 999, borderWidth: StyleSheet.hairlineWidth, gap: 2 },
  langOpt: { minWidth: 30, height: 26, paddingHorizontal: 6, borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  bell: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  badge: {
    position: 'absolute',
    top: -3,
    right: -3,
    minWidth: 18,
    height: 18,
    paddingHorizontal: 4,
    borderRadius: 9,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
