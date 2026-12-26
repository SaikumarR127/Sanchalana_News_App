import { useLocalSearchParams } from 'expo-router';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';

import { AppHeader } from '@/components/AppHeader';
import { BackBar, PillButton } from '@/components/chrome';
import { EmptyState, SectionHeader, VideoRow } from '@/components/content';
import { Txt } from '@/components/Txt';
import { YouTubePlayer } from '@/components/youtube/YouTubePlayer';
import { getVideo, getVideos } from '@/data/api';
import { useT, useTheme, useTimeAgo } from '@/hooks/ui';
import { useAsync } from '@/hooks/use-async';
import { openInYouTube, shareVideo } from '@/services/share';
import { useAppState } from '@/state/app-state';

export default function VideoScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { c } = useTheme();
  const t = useT();
  const ago = useTimeAgo();
  const { isSaved, toggleSaved } = useAppState();

  const { data, loading } = useAsync(async () => {
    const [video, more] = await Promise.all([getVideo(id), getVideos('video', 12)]);
    return { video, more: more.filter((v) => v.id !== id).slice(0, 8) };
  }, id);

  const video = data?.video;
  const saved = video ? isSaved({ type: 'video', id: video.id }) : false;

  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <AppHeader />
      <BackBar />
      {loading ? (
        <ActivityIndicator style={{ marginTop: 40 }} color={c.accent} />
      ) : !video ? (
        <EmptyState icon="alert-circle-outline" text={t('errorLoading')} />
      ) : (
        <ScrollView contentContainerStyle={{ paddingBottom: 32 }}>
          <YouTubePlayer key={video.id} videoId={video.youtubeId} style={styles.player} />
          <View style={{ padding: 16, gap: 6 }}>
            <Txt size={18} weight="800">
              {video.title}
            </Txt>
            <Txt size={12} color="textMuted">
              Sanchalana News{video.publishedAt ? ` · ${ago(video.publishedAt)}` : ''}
            </Txt>
            <View style={styles.actions}>
              <PillButton icon="arrow-redo-outline" label={t('share')} onPress={() => shareVideo(video)} />
              <PillButton
                icon={saved ? 'bookmark' : 'bookmark-outline'}
                label={saved ? t('saved') : t('save')}
                active={saved}
                onPress={() => toggleSaved({ type: 'video', id: video.id })}
              />
              <PillButton icon="logo-youtube" label="YouTube" onPress={() => openInYouTube(video)} />
            </View>
          </View>
          {data?.more.length ? (
            <>
              <SectionHeader title={t('latestVideos')} />
              {data.more.map((v) => (
                <VideoRow key={v.id} video={v} />
              ))}
            </>
          ) : null}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  player: { width: '100%', aspectRatio: 16 / 9 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 },
});
