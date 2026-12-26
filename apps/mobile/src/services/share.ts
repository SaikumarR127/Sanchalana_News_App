import { Linking, Platform, Share } from 'react-native';

import type { Article, Video } from '@/data/types';

export const youtubeUrl = (v: Pick<Video, 'youtubeId' | 'kind'>) =>
  v.kind === 'short'
    ? `https://www.youtube.com/shorts/${v.youtubeId}`
    : `https://www.youtube.com/watch?v=${v.youtubeId}`;

export const youtubeThumb = (youtubeId: string, quality: 'hq' | 'mq' = 'hq') =>
  `https://i.ytimg.com/vi/${youtubeId}/${quality}default.jpg`;

async function shareLink(title: string, url: string) {
  if (Platform.OS === 'web') {
    const nav = typeof navigator !== 'undefined' ? (navigator as Navigator) : undefined;
    if (nav?.share) {
      await nav.share({ title, url }).catch(() => {});
    } else if (nav?.clipboard) {
      await nav.clipboard.writeText(url).catch(() => {});
    }
    return;
  }
  await Share.share({ message: `${title}\n${url}`, url, title }).catch(() => {});
}

export const shareArticle = (a: Article) => shareLink(a.title, a.sourceUrl);
export const shareVideo = (v: Video) => shareLink(v.title, youtubeUrl(v));
export const openInYouTube = (v: Video) => Linking.openURL(youtubeUrl(v));
