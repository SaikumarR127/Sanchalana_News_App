import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import { ActivityIndicator, Linking, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { AppHeader } from '@/components/AppHeader';
import { BackBar, PillButton } from '@/components/chrome';
import { EmptyState, SectionHeader, VideoRail } from '@/components/content';
import { Thumb } from '@/components/Thumb';
import { Txt } from '@/components/Txt';
import { getArticle, getCategories, getVideosByIds } from '@/data/api';
import { useCategoryName, useT, useTheme, useTimeAgo } from '@/hooks/ui';
import { useAsync } from '@/hooks/use-async';
import { shareArticle } from '@/services/share';
import { useAppState, type TextScale } from '@/state/app-state';

export default function ArticleScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { c } = useTheme();
  const t = useT();
  const ago = useTimeAgo();
  const catName = useCategoryName();
  const { isSaved, toggleSaved, textScale, set } = useAppState();

  const { data, loading } = useAsync(async () => {
    const article = await getArticle(id);
    const related = article ? await getVideosByIds(article.relatedVideoIds) : [];
    return { article, related };
  }, id);

  const article = data?.article;
  const cat = article ? getCategories().find((x) => x.id === article.categoryId) : undefined;
  const saved = article ? isSaved({ type: 'article', id: article.id }) : false;

  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <AppHeader />
      <BackBar tag={cat ? catName(cat) : undefined} />
      {loading ? (
        <ActivityIndicator style={{ marginTop: 40 }} color={c.accent} />
      ) : !article ? (
        <EmptyState icon="alert-circle-outline" text={t('errorLoading')} />
      ) : (
        <ScrollView contentContainerStyle={{ paddingBottom: 32 }}>
          <View style={styles.pad}>
            <Txt size={22} weight="800">
              {article.title}
            </Txt>
            {/* Play Store news policy: publisher, author and date on every article. */}
            <Txt size={12} color="textMuted" style={{ marginTop: 6 }}>
              {t('by')} {article.author} · {ago(article.publishedAt)} · {t('source')}:{' '}
              <Txt size={12} color="chip" onPress={() => Linking.openURL(article.sourceUrl)}>
                sanchalananews.com
              </Txt>
            </Txt>
          </View>

          <Thumb uri={article.coverUrl} aspect={16 / 9} style={{ marginHorizontal: 16, marginTop: 12 }} />

          {article.summary ? (
            <Txt size={16} weight="600" color="textMuted" style={[styles.pad, { marginTop: 14 }]}>
              {article.summary}
            </Txt>
          ) : null}

          <View style={[styles.pad, { gap: 12, marginTop: 12 }]}>
            {article.body.map((p, i) => (
              <Txt key={i} size={16}>
                {p}
              </Txt>
            ))}
          </View>

          <View style={[styles.actions, styles.pad]}>
            <PillButton icon="arrow-redo-outline" label={t('share')} onPress={() => shareArticle(article)} />
            <PillButton
              icon={saved ? 'bookmark' : 'bookmark-outline'}
              label={saved ? t('saved') : t('save')}
              active={saved}
              onPress={() => toggleSaved({ type: 'article', id: article.id })}
            />
            <PillButton
              icon="text"
              label={t('textSize')}
              onPress={() => set({ textScale: ((textScale + 1) % 4) as TextScale })}
            />
          </View>

          <View style={[styles.pad, { gap: 2, marginTop: 6 }]}>
            <Txt size={12} color="textFaint">
              {t('publisher')}: {article.publisher}
              {article.updatedAt ? ` · ${t('updated')} ${ago(article.updatedAt)}` : ''}
            </Txt>
          </View>

          <View style={[styles.links, { borderColor: c.border }]}>
            <LinkRow icon="globe-outline" label={t('readOnWebsite')} onPress={() => Linking.openURL(article.sourceUrl)} />
            <LinkRow
              icon="flag-outline"
              label={t('reportOrCorrect')}
              onPress={() => router.push({ pathname: '/report', params: { type: 'article', id: article.id } })}
            />
          </View>

          {data?.related.length ? (
            <>
              <SectionHeader title={t('relatedVideos')} />
              <VideoRail videos={data.related} />
            </>
          ) : null}
        </ScrollView>
      )}
    </View>
  );
}

function LinkRow({ icon, label, onPress }: { icon: keyof typeof Ionicons.glyphMap; label: string; onPress: () => void }) {
  const { c } = useTheme();
  return (
    <Pressable onPress={onPress} style={styles.linkRow}>
      <Ionicons name={icon} size={16} color={c.textMuted} />
      <Txt size={13} color="textMuted" style={{ flex: 1 }}>
        {label}
      </Txt>
      <Ionicons name="chevron-forward" size={14} color={c.textFaint} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pad: { paddingHorizontal: 16 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 20 },
  links: { marginTop: 16, marginHorizontal: 16, borderTopWidth: StyleSheet.hairlineWidth },
  linkRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12 },
});
