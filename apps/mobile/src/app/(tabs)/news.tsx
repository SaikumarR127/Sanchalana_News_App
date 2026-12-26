import Ionicons from '@expo/vector-icons/Ionicons';
import { useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, TextInput, View } from 'react-native';

import { AppHeader } from '@/components/AppHeader';
import { ArticleRow, CategoryChips, EmptyState } from '@/components/content';
import { Txt } from '@/components/Txt';
import { getArticles, getCategories } from '@/data/api';
import type { Article, CategoryId } from '@/data/types';
import { useT, useTheme } from '@/hooks/ui';
import { radius } from '@/theme/colors';

const isCategory = (v: unknown): v is CategoryId => getCategories().some((c) => c.id === v);

type ListState = { key: string; items: Article[]; cursor: number | null };

export default function NewsScreen() {
  const { c } = useTheme();
  const t = useT();
  const params = useLocalSearchParams<{ category?: string }>();

  const [category, setCategory] = useState<CategoryId>(isCategory(params.category) ? params.category : 'all');
  const [query, setQuery] = useState('');
  const [debounced, setDebounced] = useState('');
  const [list, setList] = useState<ListState | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  // A category chosen on Home arrives as a route param.
  const [lastParam, setLastParam] = useState(params.category);
  if (params.category !== lastParam) {
    setLastParam(params.category);
    if (isCategory(params.category)) setCategory(params.category);
  }

  useEffect(() => {
    const id = setTimeout(() => setDebounced(query), 250);
    return () => clearTimeout(id);
  }, [query]);

  const listKey = `${category}|${debounced}`;
  const fetchFirst = useCallback(
    () => getArticles({ categoryId: category, query: debounced, cursor: 0 }),
    [category, debounced],
  );

  useEffect(() => {
    let cancelled = false;
    fetchFirst().then((page) => {
      if (!cancelled) setList({ key: listKey, items: page.items, cursor: page.nextCursor });
    });
    return () => {
      cancelled = true;
    };
  }, [fetchFirst, listKey]);

  const current = list?.key === listKey ? list : null;
  const loading = !current;
  const items = current?.items ?? [];
  const cursor = current?.cursor ?? null;

  const refresh = async () => {
    setRefreshing(true);
    try {
      const page = await fetchFirst();
      setList({ key: listKey, items: page.items, cursor: page.nextCursor });
    } finally {
      setRefreshing(false);
    }
  };

  const loadMore = async () => {
    if (!current || current.cursor === null || loadingMore) return;
    const key = listKey;
    setLoadingMore(true);
    try {
      const page = await getArticles({ categoryId: category, query: debounced, cursor: current.cursor });
      setList((prev) =>
        prev && prev.key === key ? { key, items: [...prev.items, ...page.items], cursor: page.nextCursor } : prev,
      );
    } finally {
      setLoadingMore(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <AppHeader />
      <View style={[styles.search, { backgroundColor: c.surface, borderColor: c.border }]}>
        <Ionicons name="search" size={16} color={c.textMuted} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder={t('searchNews')}
          placeholderTextColor={c.textFaint}
          style={[styles.input, { color: c.text }]}
          returnKeyType="search"
          autoCorrect={false}
        />
        {query ? (
          <Pressable hitSlop={8} onPress={() => setQuery('')}>
            <Ionicons name="close-circle" size={16} color={c.textFaint} />
          </Pressable>
        ) : null}
      </View>
      <View style={{ paddingBottom: 6 }}>
        <CategoryChips value={category} onChange={setCategory} />
      </View>
      {loading ? (
        <ActivityIndicator style={{ marginTop: 40 }} color={c.accent} />
      ) : (
        <FlatList
          data={items}
          keyExtractor={(a) => a.id}
          renderItem={({ item }) => <ArticleRow article={item} />}
          onEndReached={loadMore}
          onEndReachedThreshold={0.4}
          keyboardDismissMode="on-drag"
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={c.accent} colors={[c.accent]} />
          }
          ListEmptyComponent={<EmptyState icon="newspaper-outline" text={t('noResults')} />}
          ListFooterComponent={
            items.length ? (
              <View style={{ padding: 18, alignItems: 'center' }}>
                {loadingMore ? (
                  <ActivityIndicator color={c.accent} />
                ) : cursor === null ? (
                  <Txt size={12} color="textFaint">
                    {t('endOfList')}
                  </Txt>
                ) : null}
              </View>
            ) : undefined
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: 16,
    marginTop: 12,
    marginBottom: 10,
    paddingHorizontal: 12,
    height: 42,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  input: { flex: 1, fontSize: 14, paddingVertical: 0, outlineStyle: 'none' } as never,
});
