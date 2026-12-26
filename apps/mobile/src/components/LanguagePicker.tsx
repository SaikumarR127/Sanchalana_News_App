import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '@/hooks/ui';
import type { Language } from '@/i18n/strings';
import { useAppState } from '@/state/app-state';
import { radius } from '@/theme/colors';

import { BrandMark } from './BrandMark';
import { Txt } from './Txt';

const OPTIONS: { value: Language; label: string; sub: string }[] = [
  { value: 'kn', label: 'ಕನ್ನಡ', sub: 'Kannada' },
  { value: 'en', label: 'English', sub: 'ಇಂಗ್ಲಿಷ್' },
];

/** Shown once, on first launch. Text is bilingual because no language is chosen yet. */
export function LanguagePicker() {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const { set } = useAppState();

  return (
    <View style={[styles.wrap, { backgroundColor: c.background, paddingTop: insets.top + 24, paddingBottom: insets.bottom + 24 }]}>
      <View style={styles.top}>
        <BrandMark size={128} full />
        <Txt size={22} weight="800" fixed style={styles.center}>
          ಸಂಚಲನ ನ್ಯೂಸ್ ಟಿವಿ
        </Txt>
        <Txt size={14} color="textMuted" fixed style={styles.center}>
          Sanchalana News TV
        </Txt>
      </View>

      <View style={{ gap: 12 }}>
        <Txt size={18} weight="700" fixed style={styles.center}>
          ನಿಮ್ಮ ಭಾಷೆ ಆಯ್ಕೆಮಾಡಿ
        </Txt>
        <Txt size={15} color="textMuted" fixed style={[styles.center, { marginBottom: 8 }]}>
          Choose your language
        </Txt>
        {OPTIONS.map((o) => (
          <Pressable
            key={o.value}
            accessibilityRole="button"
            accessibilityLabel={`${o.label} (${o.sub})`}
            onPress={() => set({ language: o.value, languageChosen: true })}
            style={({ pressed }) => [
              styles.option,
              { backgroundColor: c.surface, borderColor: pressed ? c.accent : c.border },
            ]}>
            <View style={{ flex: 1 }}>
              <Txt size={20} weight="800" fixed>
                {o.label}
              </Txt>
              <Txt size={13} color="textMuted" fixed>
                {o.sub}
              </Txt>
            </View>
            <Ionicons name="chevron-forward" size={20} color={c.textFaint} />
          </Pressable>
        ))}
      </View>

      <Txt size={12} color="textFaint" fixed style={styles.center}>
        ಪ್ರೊಫೈಲ್‌ನಲ್ಲಿ ಯಾವಾಗ ಬೇಕಾದರೂ ಬದಲಾಯಿಸಿ.{'\n'}Change it anytime in Profile.
      </Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, paddingHorizontal: 24, justifyContent: 'space-between' },
  top: { alignItems: 'center', gap: 8, marginTop: 24 },
  center: { textAlign: 'center' },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingVertical: 16,
    borderRadius: radius.lg,
    borderWidth: 1.5,
  },
});
