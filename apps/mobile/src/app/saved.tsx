import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, View } from 'react-native';

import { AppHeader } from '@/components/AppHeader';
import { BackBar, ScreenTitle } from '@/components/chrome';
import { ArticleRow, EmptyState, SectionHeader, VideoRow } from '@/components/content';
import { resolveRefs } from '@/data/api';
import type { ContentRef } from '@/data/types';
import { useT, useTheme } from '@/hooks/ui';
import { useAsync } from '@/hooks/use-async';
import { useAppState } from '@/state/app-state';

export default function SavedScreen() {
  const { c } = useTheme();
  const t = useT();
  const { saved, isSaved, toggleSaved } = useAppState();
  const key = saved.map((s) => `${s.type}:${s.id}`).join(',');
  const { data, loading } = useAsync(() => resolveRefs(saved), key);

  // The last list stays on screen while it reloads, so a removed item disappears at once.
  const [shown, setShown] = useState(data);
  if (data && data !== shown) setShown(data);
  const items = (shown ?? []).filter((x) => isSaved(x.ref));

  const remove = (ref: ContentRef) => (
    <Pressable hitSlop={10} onPress={() => toggleSaved(ref)} accessibilityLabel="Remove">
      <Ionicons name="bookmark" size={18} color={c.chip} />
    </Pressable>
  );

  const articles = items.filter((x) => 'article' in x && x.article);
  const videos = items.filter((x) => 'video' in x && x.video);

  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <AppHeader />
      <BackBar />
      <ScreenTitle>{t('savedItems')}</ScreenTitle>
      {!saved.length ? (
        <EmptyState icon="bookmark-outline" text={t('noSaved')} />
      ) : loading && !items.length ? (
        <ActivityIndicator style={{ marginTop: 40 }} color={c.accent} />
      ) : (
        <ScrollView contentContainerStyle={{ paddingBottom: 32 }}>
          {articles.length ? <SectionHeader title={t('articles')} /> : null}
          {articles.map((x) =>
            'article' in x && x.article ? (
              <ArticleRow key={x.article.id} article={x.article} trailing={remove(x.ref)} />
            ) : null,
          )}
          {videos.length ? <SectionHeader title={`${t('videos')} · ${t('shorts')}`} /> : null}
          {videos.map((x) =>
            'video' in x && x.video ? <VideoRow key={x.video.id} video={x.video} trailing={remove(x.ref)} /> : null,
          )}
        </ScrollView>
      )}
    </View>
  );
}
