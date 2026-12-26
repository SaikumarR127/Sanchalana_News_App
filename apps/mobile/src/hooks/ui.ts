import { useCallback } from 'react';
import { useColorScheme, useWindowDimensions } from 'react-native';

import type { Category } from '@/data/types';
import { strings, type StringKey } from '@/i18n/strings';
import { useAppState } from '@/state/app-state';
import { dark, light } from '@/theme/colors';

export function useTheme() {
  const { themeMode } = useAppState();
  const system = useColorScheme();
  const isDark = themeMode === 'system' ? system !== 'light' : themeMode === 'dark';
  return { c: isDark ? dark : light, isDark };
}

export function useT() {
  const { language } = useAppState();
  return useCallback((key: StringKey) => strings[language][key], [language]);
}

/** Laptops, tablets in landscape and TVs: side rail and the big player instead of bottom tabs. */
export function useIsWide() {
  return useWindowDimensions().width >= 900;
}

const SCALES = [0.9, 1, 1.12, 1.25] as const;

export function useFontScale() {
  const { textScale } = useAppState();
  return SCALES[textScale];
}

export function useCategoryName() {
  const { language } = useAppState();
  return useCallback((c: Category) => (language === 'kn' ? c.nameKn : c.nameEn), [language]);
}

const MONTHS = {
  en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
  kn: ['ಜನ', 'ಫೆಬ್ರ', 'ಮಾರ್ಚ್', 'ಏಪ್ರಿ', 'ಮೇ', 'ಜೂನ್', 'ಜುಲೈ', 'ಆಗ', 'ಸೆಪ್ಟೆಂ', 'ಅಕ್ಟೋ', 'ನವೆಂ', 'ಡಿಸೆಂ'],
};

/** "12m ago", "3h ago", "2d ago", then a date such as "27 Nov". */
export function useTimeAgo() {
  const t = useT();
  const { language } = useAppState();
  return useCallback(
    (iso: string | null | undefined) => {
      if (!iso) return '';
      const d = new Date(iso);
      const diff = Date.now() - d.getTime();
      const min = Math.floor(diff / 60_000);
      if (min < 1) return t('justNow');
      if (min < 60) return `${min}${t('minShort')} ${t('ago')}`;
      const h = Math.floor(min / 60);
      if (h < 24) return `${h}${t('hourShort')} ${t('ago')}`;
      const days = Math.floor(h / 24);
      if (days < 7) return `${days}${t('dayShort')} ${t('ago')}`;
      const sameYear = d.getFullYear() === new Date().getFullYear();
      return `${d.getDate()} ${MONTHS[language][d.getMonth()]}${sameYear ? '' : ` ${d.getFullYear()}`}`;
    },
    [t, language],
  );
}
