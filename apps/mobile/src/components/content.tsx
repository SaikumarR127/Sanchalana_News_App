// Cards, rows and chips shared by Home, News, Article and Saved.
import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { getCategories } from '@/data/api';
import type { Article, BreakingItem, CategoryId, ContentRef, Video, ViewerVideo } from '@/data/types';
import { useCategoryName, useT, useTheme, useTimeAgo } from '@/hooks/ui';
import { youtubeThumb } from '@/services/share';
import { radius } from '@/theme/colors';

import { Thumb } from './Thumb';
import { Txt } from './Txt';

export function openRef(ref: ContentRef) {
  if (ref.type === 'article') router.push({ pathname: '/article/[id]', params: { id: ref.id } });
  else if (ref.type === 'short') router.push({ pathname: '/(tabs)/shorts', params: { start: ref.id } });
  else router.push({ pathname: '/video/[id]', params: { id: ref.id } });
}

export function SectionHeader({ title, onSeeAll }: { title: string; onSeeAll?: () => void }) {
  const t = useT();
  return (
    <View style={styles.sectionHeader}>
      <Txt size={12} weight="800" color="textMuted" style={styles.caps} fixed>
        {title}
      </Txt>
      {onSeeAll ? (
        <Pressable hitSlop={8} onPress={onSeeAll}>
          <Txt size={12} weight="700" color="chip" fixed>
            {t('seeAll')}
          </Txt>
        </Pressable>
      ) : null}
    </View>
  );
}

export function CategoryChips({
  value,
  onChange,
}: {
  value: CategoryId;
  onChange: (id: CategoryId) => void;
}) {
  const { c } = useTheme();
  const name = useCategoryName();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
      {getCategories().map((cat) => {
        const active = cat.id === value;
        return (
          <Pressable
            key={cat.id}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            onPress={() => onChange(cat.id)}
            style={[
              styles.chip,
              active
                ? { backgroundColor: c.chip, borderColor: c.chip }
                : { backgroundColor: c.surface, borderColor: c.border },
            ]}>
            <Txt size={13} weight={active ? '700' : '500'} color={active ? 'chipText' : 'text'} fixed>
              {name(cat)}
            </Txt>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

export function BreakingCard({ item }: { item: BreakingItem }) {
  const { c } = useTheme();
  const t = useT();
  const ago = useTimeAgo();
  return (
    <Pressable onPress={() => openRef(item.target)} style={styles.breaking}>
      <View style={[styles.breakingTag, { backgroundColor: c.accent }]}>
        <Txt size={10} weight="800" color="accentText" fixed style={styles.caps}>
          {t('breaking')}
        </Txt>
      </View>
      <Thumb uri={item.imageUrl} aspect={16 / 9} />
      <Txt size={17} weight="800" style={{ marginTop: 10 }} lines={3}>
        {item.title}
      </Txt>
      <Txt size={12} color="textMuted" style={{ marginTop: 2 }}>
        {t('liveUpdates')} · {ago(item.createdAt)}
      </Txt>
    </Pressable>
  );
}

export function VideoCard({ video, width = 168 }: { video: Video; width?: number }) {
  const ago = useTimeAgo();
  return (
    <Pressable style={{ width }} onPress={() => openRef({ type: video.kind, id: video.id })}>
      <Thumb uri={youtubeThumb(video.youtubeId, 'mq')} aspect={16 / 9} play />
      <Txt size={13} weight="700" lines={2} style={{ marginTop: 6 }}>
        {video.title}
      </Txt>
      <Txt size={11} color="textMuted" lines={1}>
        Sanchalana{video.publishedAt ? ` · ${ago(video.publishedAt)}` : ''}
      </Txt>
    </Pressable>
  );
}

export function VideoRail({ videos }: { videos: Video[] }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.rail}>
      {videos.map((v) => (
        <VideoCard key={v.id} video={v} />
      ))}
    </ScrollView>
  );
}

export function ViewerVideoRail({ videos }: { videos: ViewerVideo[] }) {
  const ago = useTimeAgo();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.rail}>
      {videos.map((v) => (
        <Pressable
          key={v.id}
          accessibilityRole="button"
          style={{ width: 168 }}
          onPress={() => router.push({ pathname: '/viewer-video/[id]', params: { id: v.id } })}>
          <Thumb uri={v.poster} aspect={16 / 9} play />
          <Txt size={13} weight="700" lines={2} style={{ marginTop: 6 }}>
            {v.title}
          </Txt>
          <Txt size={11} color="textMuted" lines={1}>
            {ago(v.publishedAt)}
          </Txt>
        </Pressable>
      ))}
    </ScrollView>
  );
}

export function ArticleRow({ article, trailing }: { article: Article; trailing?: ReactNode }) {
  const { c } = useTheme();
  const ago = useTimeAgo();
  const name = useCategoryName();
  const cat = getCategories().find((x) => x.id === article.categoryId);
  return (
    <Pressable
      onPress={() => openRef({ type: 'article', id: article.id })}
      style={({ pressed }) => [styles.row, { borderBottomColor: c.border, opacity: pressed ? 0.7 : 1 }]}>
      <Thumb uri={article.coverUrl} style={styles.rowThumb} rounded={radius.sm} small />
      <View style={{ flex: 1 }}>
        <Txt size={14} weight="700" lines={3}>
          {article.title}
        </Txt>
        <Txt size={11} color="textMuted" style={{ marginTop: 4 }}>
          {cat ? name(cat) : ''} · {ago(article.publishedAt)}
        </Txt>
      </View>
      {trailing}
    </Pressable>
  );
}

export function VideoRow({ video, trailing }: { video: Video; trailing?: ReactNode }) {
  const { c } = useTheme();
  const ago = useTimeAgo();
  return (
    <Pressable
      onPress={() => openRef({ type: video.kind, id: video.id })}
      style={({ pressed }) => [styles.row, { borderBottomColor: c.border, opacity: pressed ? 0.7 : 1 }]}>
      <Thumb uri={youtubeThumb(video.youtubeId, 'mq')} style={styles.rowThumb} rounded={radius.sm} play />
      <View style={{ flex: 1 }}>
        <Txt size={14} weight="700" lines={3}>
          {video.title}
        </Txt>
        <Txt size={11} color="textMuted" style={{ marginTop: 4 }}>
          {video.kind === 'short' ? 'Shorts' : 'YouTube'}
          {video.publishedAt ? ` · ${ago(video.publishedAt)}` : ''}
        </Txt>
      </View>
      {trailing}
    </Pressable>
  );
}

export function EmptyState({ icon, text }: { icon: keyof typeof Ionicons.glyphMap; text: string }) {
  const { c } = useTheme();
  return (
    <View style={styles.empty}>
      <Ionicons name={icon} size={36} color={c.textFaint} />
      <Txt color="textMuted" style={{ textAlign: 'center' }}>
        {text}
      </Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  caps: { letterSpacing: 0.8, textTransform: 'uppercase' },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    marginTop: 22,
    marginBottom: 10,
  },
  chips: { gap: 8, paddingHorizontal: 16 },
  chip: {
    paddingHorizontal: 14,
    height: 34,
    borderRadius: radius.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  breaking: { paddingHorizontal: 16, paddingTop: 14 },
  breakingTag: {
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 4,
    marginBottom: 8,
  },
  rail: { gap: 12, paddingHorizontal: 16 },
  row: {
    flexDirection: 'row',
    gap: 12,
    paddingVertical: 12,
    marginHorizontal: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
    alignItems: 'flex-start',
  },
  rowThumb: { width: 104, height: 70 },
  empty: { alignItems: 'center', gap: 10, padding: 40 },
});
