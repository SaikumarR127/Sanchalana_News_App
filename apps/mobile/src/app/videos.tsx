import { ActivityIndicator, FlatList, View } from 'react-native';

import { AppHeader } from '@/components/AppHeader';
import { BackBar, ScreenTitle } from '@/components/chrome';
import { VideoRow } from '@/components/content';
import { getVideos } from '@/data/api';
import { useT, useTheme } from '@/hooks/ui';
import { useAsync } from '@/hooks/use-async';

export default function AllVideosScreen() {
  const { c } = useTheme();
  const t = useT();
  const { data, loading } = useAsync(() => getVideos('video', 50));
  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <AppHeader />
      <BackBar />
      <ScreenTitle>{t('latestVideos')}</ScreenTitle>
      {loading ? (
        <ActivityIndicator style={{ marginTop: 40 }} color={c.accent} />
      ) : (
        <FlatList data={data ?? []} keyExtractor={(v) => v.id} renderItem={({ item }) => <VideoRow video={item} />} />
      )}
    </View>
  );
}
