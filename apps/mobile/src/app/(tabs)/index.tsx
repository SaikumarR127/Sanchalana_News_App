import { router } from 'expo-router';
import { ActivityIndicator, RefreshControl, ScrollView, View } from 'react-native';

import { AppHeader } from '@/components/AppHeader';
import { HeroPlayer } from '@/components/HeroPlayer';
import { PrimaryButton } from '@/components/chrome';
import { ArticleRow, BreakingCard, CategoryChips, SectionHeader, VideoRail, ViewerVideoRail } from '@/components/content';
import { getAppConfig, getArticles, getBreaking, getVideos, getViewerVideos } from '@/data/api';
import type { HomeSectionKey } from '@/data/types';
import { useIsWide, useT, useTheme } from '@/hooks/ui';
import { useAsync } from '@/hooks/use-async';

export default function HomeScreen() {
  const { c } = useTheme();
  const t = useT();
  const wide = useIsWide();

  const { data, loading, refreshing, refresh } = useAsync(async (fresh) => {
    const [config, breaking, videos, shorts, articles, viewerVideos] = await Promise.all([
      getAppConfig(fresh),
      getBreaking(),
      getVideos('video', 24), // the wide-screen player picks per category from these
      getVideos('short', 8),
      getArticles({ limit: 6 }),
      getViewerVideos().catch(() => []), // an extra: must not take Home down with it
    ]);
    return { config, breaking, videos, shorts, articles: articles.items, viewerVideos };
  });

  const renderSection = (key: HomeSectionKey) => {
    if (!data) return null;
    switch (key) {
      case 'breaking':
        return data.breaking[0] ? <BreakingCard key={key} item={data.breaking[0]} /> : null;
      case 'latest_videos':
        return data.videos.length ? (
          <View key={key}>
            <SectionHeader title={t('latestVideos')} onSeeAll={() => router.push('/videos')} />
            <VideoRail videos={data.videos.slice(0, 8)} />
          </View>
        ) : null;
      case 'shorts':
        return data.shorts.length ? (
          <View key={key}>
            <SectionHeader title={t('shorts')} onSeeAll={() => router.push('/(tabs)/shorts')} />
            <VideoRail videos={data.shorts} />
          </View>
        ) : null;
      case 'categories':
        return (
          <View key={key}>
            <SectionHeader title={t('categories')} />
            <CategoryChips
              value="all"
              onChange={(id) => router.push({ pathname: '/(tabs)/news', params: { category: id } })}
            />
          </View>
        );
      case 'viewer_videos':
        return (
          <View key={key}>
            <SectionHeader title={t('viewerVideos')} />
            {data.viewerVideos.length ? <ViewerVideoRail videos={data.viewerVideos} /> : null}
            <View style={{ padding: 16 }}>
              <PrimaryButton label={t('sendYourVideo')} onPress={() => router.push('/record')} />
            </View>
          </View>
        );
      case 'articles':
        return (
          <View key={key}>
            <SectionHeader title={t('newsArticles')} onSeeAll={() => router.push('/(tabs)/news')} />
            {data.articles.map((a) => (
              <ArticleRow key={a.id} article={a} />
            ))}
          </View>
        );
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <AppHeader />
      {loading && !data ? (
        <ActivityIndicator style={{ marginTop: 40 }} color={c.accent} />
      ) : (
        <ScrollView
          contentContainerStyle={{ paddingBottom: 24 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={c.accent} colors={[c.accent]} />}>
          {wide && data?.videos.length ? <HeroPlayer videos={data.videos} /> : null}
          {data?.config.homeSections.map(renderSection)}
        </ScrollView>
      )}
    </View>
  );
}
