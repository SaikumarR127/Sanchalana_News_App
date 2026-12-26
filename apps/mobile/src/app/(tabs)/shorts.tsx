import Ionicons from '@expo/vector-icons/Ionicons';
import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  View,
  type FlatListProps,
  type LayoutChangeEvent,
} from 'react-native';

import { AppHeader } from '@/components/AppHeader';
import { EmptyState } from '@/components/content';
import { Thumb } from '@/components/Thumb';
import { Txt } from '@/components/Txt';
import { YouTubePlayer } from '@/components/youtube/YouTubePlayer';
import { getVideos } from '@/data/api';
import type { Video } from '@/data/types';
import { useT, useTheme } from '@/hooks/ui';
import { useAsync } from '@/hooks/use-async';
import { openInYouTube, shareVideo, youtubeThumb } from '@/services/share';
import { useAppState } from '@/state/app-state';

type ViewableInfo = Parameters<NonNullable<FlatListProps<Video>['onViewableItemsChanged']>>[0];

const compact = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(n >= 10000 ? 0 : 1)}k` : String(n));

export default function ShortsScreen() {
  const { c } = useTheme();
  const t = useT();
  const { start } = useLocalSearchParams<{ start?: string }>();
  const { data: shorts, loading } = useAsync(() => getVideos('short', 30));
  const [height, setHeight] = useState(0);
  const [active, setActive] = useState(0);
  const [focused, setFocused] = useState(true);
  const [paused, setPaused] = useState(false);
  const list = useRef<FlatList<Video>>(null);

  // Pause when the user leaves the tab; resume when they come back.
  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      return () => setFocused(false);
    }, []),
  );

  // Opening a specific Short (from Home or a notification) jumps to it.
  const startIndex = shorts && start ? shorts.findIndex((s) => s.id === start) : -1;
  const [handledStart, setHandledStart] = useState<string | undefined>(undefined);
  if (shorts && start !== handledStart) {
    setHandledStart(start);
    if (startIndex >= 0) {
      setActive(startIndex);
      setPaused(false);
    }
  }
  useEffect(() => {
    if (startIndex >= 0 && height) list.current?.scrollToIndex({ index: startIndex, animated: false });
  }, [startIndex, height]);

  // Stable identity: FlatList does not allow this callback to change.
  const onViewable = useCallback(({ viewableItems }: ViewableInfo) => {
    const first = viewableItems.find((v) => v.isViewable);
    if (first?.index != null) {
      setActive(first.index);
      setPaused(false);
    }
  }, []);

  const onLayout = (e: LayoutChangeEvent) => setHeight(Math.round(e.nativeEvent.layout.height));

  return (
    <View style={{ flex: 1, backgroundColor: '#000' }}>
      <AppHeader />
      <View style={{ flex: 1 }} onLayout={onLayout}>
        {loading || !height ? (
          <ActivityIndicator style={{ marginTop: 40 }} color={c.accent} />
        ) : !shorts?.length ? (
          <EmptyState icon="play-circle-outline" text={t('noResults')} />
        ) : (
          <FlatList
            ref={list}
            data={shorts}
            keyExtractor={(s) => s.id}
            pagingEnabled
            showsVerticalScrollIndicator={false}
            decelerationRate="fast"
            snapToInterval={height}
            getItemLayout={(_, index) => ({ length: height, offset: height * index, index })}
            onViewableItemsChanged={onViewable}
            viewabilityConfig={{ itemVisiblePercentThreshold: 70 }}
            windowSize={3}
            initialNumToRender={2}
            renderItem={({ item, index }) => (
              <ShortPage
                video={item}
                height={height}
                isActive={index === active && focused}
                paused={paused}
                onTogglePause={() => setPaused((p) => !p)}
              />
            )}
          />
        )}
      </View>
    </View>
  );
}

function ShortPage({
  video,
  height,
  isActive,
  paused,
  onTogglePause,
}: {
  video: Video;
  height: number;
  isActive: boolean;
  paused: boolean;
  onTogglePause: () => void;
}) {
  const t = useT();
  const { liked, toggleLiked, isSaved, toggleSaved } = useAppState();
  const isLiked = liked.includes(video.id);
  const saved = isSaved({ type: 'short', id: video.id });

  return (
    <View style={{ height, backgroundColor: '#000' }}>
      {isActive ? (
        <YouTubePlayer videoId={video.youtubeId} paused={paused} loop controls={false} style={StyleSheet.absoluteFill} />
      ) : (
        <Thumb uri={youtubeThumb(video.youtubeId)} style={StyleSheet.absoluteFill} rounded={0} />
      )}

      {/* Transparent layer: lets vertical swipes reach the list and turns taps into play/pause. */}
      <Pressable style={StyleSheet.absoluteFill} onPress={onTogglePause} accessibilityLabel="Play or pause">
        {isActive && paused ? (
          <View style={styles.pausedIcon}>
            <Ionicons name="play" size={44} color="rgba(255,255,255,0.9)" />
          </View>
        ) : null}
      </Pressable>

      <View style={styles.rail}>
        <RailButton
          icon={isLiked ? 'heart' : 'heart-outline'}
          color={isLiked ? '#FF3B5C' : '#fff'}
          label={compact(video.likes + (isLiked ? 1 : 0)) || t('like')}
          onPress={() => toggleLiked(video.id)}
        />
        <RailButton icon="arrow-redo-outline" label={t('share')} onPress={() => shareVideo(video)} />
        <RailButton
          icon={saved ? 'bookmark' : 'bookmark-outline'}
          label={saved ? t('saved') : t('save')}
          onPress={() => toggleSaved({ type: 'short', id: video.id })}
        />
        <RailButton icon="logo-youtube" label="YouTube" onPress={() => openInYouTube(video)} />
      </View>

      <View style={styles.caption} pointerEvents="none">
        <Txt size={15} weight="700" style={styles.shadow} lines={3}>
          {video.title}
        </Txt>
        <Txt size={12} style={[styles.shadow, { opacity: 0.85 }]}>
          Sanchalana · #shorts
        </Txt>
      </View>
    </View>
  );
}

function RailButton({
  icon,
  label,
  onPress,
  color = '#fff',
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
  color?: string;
}) {
  return (
    <Pressable onPress={onPress} hitSlop={6} style={styles.railBtn} accessibilityRole="button" accessibilityLabel={label}>
      <Ionicons name={icon} size={28} color={color} style={styles.iconShadow} />
      <Txt size={11} weight="600" fixed style={[styles.shadow, { color: '#fff' }]}>
        {label}
      </Txt>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pausedIcon: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  rail: { position: 'absolute', right: 10, bottom: 90, gap: 18, alignItems: 'center' },
  railBtn: { alignItems: 'center', gap: 2, minWidth: 52 },
  caption: { position: 'absolute', left: 14, right: 80, bottom: 18, gap: 4 },
  iconShadow: {
    textShadowColor: 'rgba(0,0,0,0.7)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },
  shadow: {
    color: '#fff',
    textShadowColor: 'rgba(0,0,0,0.7)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },
});
