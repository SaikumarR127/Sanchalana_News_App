import { Image } from 'expo-image';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { getCategories } from '@/data/api';
import type { Video } from '@/data/types';
import { useCategoryName, useT, useTheme, useTimeAgo } from '@/hooks/ui';
import { youtubeThumb } from '@/services/share';
import { radius } from '@/theme/colors';

import { BrandMark } from './BrandMark';
import { Txt } from './Txt';
import { YouTubePlayer } from './youtube/YouTubePlayer';

// Text on the hero sits on a darkened video still, so it is white in both themes.
const ON_DARK = '#FFFFFF';
const ON_DARK_MUTED = 'rgba(255,255,255,0.72)';

/**
 * Wide-screen Home: the latest video playing big (muted until the viewer unmutes),
 * what comes next, and one chip per category that plays that category's latest video.
 */
export function HeroPlayer({ videos }: { videos: Video[] }) {
  const { c } = useTheme();
  const t = useT();
  const ago = useTimeAgo();
  const catName = useCategoryName();
  const [index, setIndex] = useState(0);

  // Categories that have at least one video, each with its newest one (videos come newest first).
  const chips = useMemo(
    () =>
      getCategories()
        .filter((cat) => cat.id !== 'all')
        .map((cat) => ({ cat, at: videos.findIndex((v) => v.categoryId === cat.id) }))
        .filter((x) => x.at >= 0),
    [videos],
  );

  const current = videos[index];
  if (!current) return null;
  const next = videos.length > 1 ? videos[(index + 1) % videos.length] : null;
  const category = getCategories().find((cat) => cat.id === current.categoryId);

  return (
    <View style={styles.hero}>
      <Image source={{ uri: youtubeThumb(current.youtubeId) }} style={StyleSheet.absoluteFill} contentFit="cover" blurRadius={30} />
      <View style={[StyleSheet.absoluteFill, styles.shade]} />

      <View style={styles.stage}>
        <View style={styles.info}>
          <View style={[styles.nowPlaying, { backgroundColor: c.accent }]}>
            <View style={styles.dot} />
            <Txt size={12} weight="800" fixed style={{ color: ON_DARK, letterSpacing: 0.6 }}>
              {t('nowPlaying')}
            </Txt>
          </View>

          <Txt size={30} weight="900" lines={3} style={{ color: ON_DARK, lineHeight: 40 }}>
            {current.title}
          </Txt>
          <Txt size={13} weight="700" style={{ color: ON_DARK_MUTED }}>
            {[category ? catName(category) : null, ago(current.publishedAt)].filter(Boolean).join('  ·  ')}
          </Txt>

          {next ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${t('upNext')}: ${next.title}`}
              onPress={() => setIndex((index + 1) % videos.length)}
              style={({ hovered }) => [styles.upNext, hovered && styles.upNextHover]}>
              <View style={styles.upNextTag}>
                <Txt size={11} weight="800" fixed style={{ color: '#111' }}>
                  {t('upNext')}
                </Txt>
              </View>
              <Txt size={13} weight="600" lines={1} style={{ color: ON_DARK, flexShrink: 1 }}>
                {next.title}
              </Txt>
            </Pressable>
          ) : null}
        </View>

        <View style={styles.playerCol}>
          <YouTubePlayer key={current.id} videoId={current.youtubeId} muted style={styles.player} />
        </View>
      </View>

      {chips.length ? (
        <View style={styles.chipsBlock}>
          <Txt size={15} weight="800" style={{ color: ON_DARK }}>
            {t('categories')}
          </Txt>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
            {chips.map(({ cat, at }) => {
              const active = current.categoryId === cat.id;
              return (
                <Pressable
                  key={cat.id}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  onPress={() => setIndex(at)}
                  style={({ hovered }) => [
                    styles.chip,
                    { borderColor: active ? c.accent : 'transparent' },
                    hovered && !active && { borderColor: 'rgba(0,0,0,0.25)' },
                  ]}>
                  <BrandMark size={20} />
                  <Txt size={13} weight={active ? '800' : '600'} fixed style={{ color: '#111' }}>
                    {catName(cat)}
                  </Txt>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { margin: 16, borderRadius: radius.lg, overflow: 'hidden', backgroundColor: '#000' },
  shade: { backgroundColor: 'rgba(6,8,12,0.7)' },
  stage: { flexDirection: 'row', gap: 28, padding: 28, paddingBottom: 12 },
  info: { flex: 1, gap: 14, justifyContent: 'center', minWidth: 0 },
  nowPlaying: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    alignSelf: 'flex-start',
    paddingHorizontal: 14,
    height: 32,
    borderRadius: radius.pill,
  },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#fff' },
  upNext: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 10, padding: 6, marginLeft: -6, borderRadius: radius.pill },
  upNextHover: { backgroundColor: 'rgba(255,255,255,0.1)' },
  upNextTag: { backgroundColor: '#fff', paddingHorizontal: 10, height: 24, borderRadius: radius.pill, justifyContent: 'center' },
  playerCol: { flex: 1.6, gap: 10 },
  player: { width: '100%', aspectRatio: 16 / 9, borderRadius: radius.md },
  chipsBlock: { gap: 10, paddingHorizontal: 28, paddingBottom: 24 },
  chips: { gap: 10 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 38,
    paddingLeft: 8,
    paddingRight: 16,
    borderRadius: radius.pill,
    borderWidth: 2,
    backgroundColor: '#fff',
  },
});
