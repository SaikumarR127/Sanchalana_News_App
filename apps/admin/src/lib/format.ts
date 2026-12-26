import type { Lang, TFn } from './i18n';

export function timeAgo(iso: string | null | undefined, t: TFn, lang: Lang) {
  if (!iso) return '—';
  const diff = Date.now() - new Date(iso).getTime();
  const future = diff < 0;
  const min = Math.round(Math.abs(diff) / 60_000);
  if (min < 1) return t('justNow');
  if (min < 60) return t(future ? 'inMin' : 'agoMin', { n: min });
  if (min < 60 * 24) return t(future ? 'inHour' : 'agoHour', { n: Math.round(min / 60) });
  if (min < 60 * 24 * 14) return t(future ? 'inDay' : 'agoDay', { n: Math.round(min / 1440) });
  return formatDate(iso, false, lang);
}

export function formatDate(iso: string | null | undefined, withTime = false, lang: Lang = 'en') {
  if (!iso) return '—';
  return new Date(iso).toLocaleString(lang === 'kn' ? 'kn-IN' : 'en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    ...(withTime ? { hour: 'numeric', minute: '2-digit' } : {}),
  });
}

/** Accepts a YouTube watch, share, Shorts or embed URL, or a bare 11-character ID. */
export function parseYouTube(input: string): { id: string; kind: 'video' | 'short' } | null {
  const s = input.trim();
  if (/^[A-Za-z0-9_-]{11}$/.test(s)) return { id: s, kind: 'video' };
  try {
    const u = new URL(s);
    const host = u.hostname.replace(/^www\.|^m\./, '');
    if (host === 'youtu.be') {
      const id = u.pathname.slice(1, 12);
      return /^[A-Za-z0-9_-]{11}$/.test(id) ? { id, kind: 'video' } : null;
    }
    if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
      const v = u.searchParams.get('v');
      if (v && /^[A-Za-z0-9_-]{11}$/.test(v)) return { id: v, kind: 'video' };
      const m = u.pathname.match(/^\/(shorts|embed|live)\/([A-Za-z0-9_-]{11})/);
      if (m) return { id: m[2], kind: m[1] === 'shorts' ? 'short' : 'video' };
    }
  } catch {
    return null;
  }
  return null;
}

export const ytThumb = (id: string) => `https://i.ytimg.com/vi/${id}/mqdefault.jpg`;

/** Value for <input type="datetime-local"> in the browser's time zone. */
export function toLocalInput(d: Date) {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
