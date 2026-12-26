'use client';

import { useI18n, type Lang } from '@/lib/i18n';

import { cx } from './ui';

/** ಕ | EN switch. `dark` styles it for the sign-in page's dark background. */
export function LanguageToggle({ dark }: { dark?: boolean }) {
  const { lang, setLang, t } = useI18n();
  return (
    <div
      role="group"
      aria-label={t('switchLanguage')}
      className={cx('inline-flex rounded-full p-0.5 text-xs font-bold', dark ? 'bg-white/10' : 'bg-white ring-1 ring-zinc-200')}
    >
      {(['kn', 'en'] as Lang[]).map((l) => (
        <button
          key={l}
          type="button"
          lang={l}
          aria-pressed={lang === l}
          onClick={() => setLang(l)}
          className={cx(
            'min-w-9 rounded-full px-2.5 py-1 transition',
            lang === l ? 'bg-accent text-white' : dark ? 'text-zinc-300 hover:text-white' : 'text-zinc-600 hover:text-ink',
          )}
        >
          {l === 'kn' ? 'ಕನ್ನಡ' : 'EN'}
        </button>
      ))}
    </div>
  );
}
