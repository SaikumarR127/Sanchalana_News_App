import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { AppHeader } from '@/components/AppHeader';
import { BackBar, ScreenTitle } from '@/components/chrome';
import { SectionHeader } from '@/components/content';
import { Txt } from '@/components/Txt';
import type { StringKey } from '@/i18n/strings';
import { useT, useTheme } from '@/hooks/ui';
import { useAppState, type TextScale, type ThemeMode } from '@/state/app-state';
import { radius } from '@/theme/colors';

const THEMES: { value: ThemeMode; label: StringKey }[] = [
  { value: 'system', label: 'themeSystem' },
  { value: 'dark', label: 'themeDark' },
  { value: 'light', label: 'themeLight' },
];

const SIZES: { value: TextScale; label: StringKey }[] = [
  { value: 0, label: 'small' },
  { value: 1, label: 'medium' },
  { value: 2, label: 'large' },
  { value: 3, label: 'extraLarge' },
];

function Segmented<T extends string | number>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: StringKey }[];
  value: T;
  onChange: (v: T) => void;
}) {
  const { c } = useTheme();
  const t = useT();
  return (
    <View style={[styles.segment, { backgroundColor: c.surface, borderColor: c.border }]}>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <Pressable
            key={String(o.value)}
            onPress={() => onChange(o.value)}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            style={[styles.segmentItem, active && { backgroundColor: c.chip }]}>
            <Txt size={13} weight="700" fixed color={active ? 'chipText' : 'textMuted'}>
              {t(o.label)}
            </Txt>
          </Pressable>
        );
      })}
    </View>
  );
}

export default function DisplayScreen() {
  const { c } = useTheme();
  const t = useT();
  const { themeMode, textScale, set } = useAppState();
  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <AppHeader />
      <BackBar />
      <ScreenTitle>{t('textAndTheme')}</ScreenTitle>
      <ScrollView>
        <SectionHeader title={t('appearance')} />
        <Segmented options={THEMES} value={themeMode} onChange={(v) => set({ themeMode: v })} />
        <SectionHeader title={t('textSizeLabel')} />
        <Segmented options={SIZES} value={textScale} onChange={(v) => set({ textScale: v })} />
        <SectionHeader title={t('preview')} />
        <View style={[styles.preview, { backgroundColor: c.surface, borderColor: c.border }]}>
          <Txt size={18} weight="800">
            ಸಂಚಲನ ನ್ಯೂಸ್ · Sanchalana News
          </Txt>
          <Txt size={16}>{t('previewText')}</Txt>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  segment: {
    flexDirection: 'row',
    marginHorizontal: 16,
    padding: 3,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  segmentItem: { flex: 1, height: 36, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center' },
  preview: { marginHorizontal: 16, padding: 16, borderRadius: radius.md, borderWidth: 1, gap: 8 },
});
