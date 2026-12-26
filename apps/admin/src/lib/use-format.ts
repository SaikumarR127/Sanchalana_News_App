'use client';

import { useCallback } from 'react';

import { formatDate, timeAgo } from './format';
import { useI18n } from './i18n';
import type { Category, Role } from './types';

/** Language-aware date, category and role helpers for components. */
export function useFormat() {
  const { t, lang } = useI18n();
  return {
    ago: useCallback((iso: string | null | undefined) => timeAgo(iso, t, lang), [t, lang]),
    date: useCallback((iso: string | null | undefined, withTime = false) => formatDate(iso, withTime, lang), [lang]),
    catName: useCallback((c: Category | undefined) => (c ? (lang === 'kn' ? c.nameKn : c.nameEn) : ''), [lang]),
    roleName: useCallback((r: Role) => t(`role_${r}`), [t]),
    roleHelp: useCallback((r: Role) => t(`roleHelp_${r}`), [t]),
    hours: useCallback((h: number) => (h === 1 ? t('hourOne') : t('hourMany', { n: h })), [t]),
  };
}
