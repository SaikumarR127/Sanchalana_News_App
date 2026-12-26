import { useLocalSearchParams } from 'expo-router';
import { ActivityIndicator, ScrollView, View } from 'react-native';

import { AppHeader } from '@/components/AppHeader';
import { BackBar } from '@/components/chrome';
import { ClipPlayer } from '@/components/ClipPlayer';
import { EmptyState } from '@/components/content';
import { Txt } from '@/components/Txt';
import { getViewerVideo, viewerVideoUrl } from '@/data/api';
import { useT, useTheme, useTimeAgo } from '@/hooks/ui';
import { useAsync } from '@/hooks/use-async';

export default function ViewerVideoScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { c } = useTheme();
  const t = useT();
  const ago = useTimeAgo();
  const { data: video, loading } = useAsync(() => getViewerVideo(id), id);

  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <AppHeader />
      <BackBar />
      {loading ? (
        <ActivityIndicator style={{ marginTop: 40 }} color={c.accent} />
      ) : !video ? (
        <EmptyState icon="alert-circle-outline" text={t('clipFailed')} />
      ) : (
        <ScrollView contentContainerStyle={{ paddingBottom: 32 }}>
          <ClipPlayer key={video.id} url={viewerVideoUrl(video.id)} />
          <View style={{ padding: 16, gap: 6 }}>
            <Txt size={18} weight="800">
              {video.title}
            </Txt>
            <Txt size={12} color="textMuted">
              {t('sentByViewer')} · {ago(video.publishedAt)}
            </Txt>
          </View>
        </ScrollView>
      )}
    </View>
  );
}
