import Ionicons from '@expo/vector-icons/Ionicons';
import { FlatList, Pressable, RefreshControl, StyleSheet, View } from 'react-native';

import { AppHeader } from '@/components/AppHeader';
import { BackBar, ScreenTitle } from '@/components/chrome';
import { EmptyState, openRef } from '@/components/content';
import { Txt } from '@/components/Txt';
import type { NotificationItem } from '@/data/types';
import { useT, useTheme, useTimeAgo } from '@/hooks/ui';
import { useAlerts } from '@/state/alerts';
import { useAppState } from '@/state/app-state';
import { useNotifications } from '@/state/notifications';
import { radius } from '@/theme/colors';

const ICONS: Record<NotificationItem['kind'], keyof typeof Ionicons.glyphMap> = {
  breaking: 'alert-circle',
  video: 'film',
  article: 'newspaper',
};

export default function NotificationsScreen() {
  const { c } = useTheme();
  const t = useT();
  const ago = useTimeAgo();
  const { alertsEnabled, markRead } = useAppState();
  const { enableAlerts } = useAlerts();
  const { items, isRead, unreadCount, refresh, loading } = useNotifications();

  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <AppHeader />
      <BackBar
        right={
          unreadCount > 0 ? (
            <Pressable hitSlop={8} onPress={() => markRead(items.map((n) => n.id))}>
              <Txt size={12} weight="600" color="chip" fixed>
                {t('markAllRead')}
              </Txt>
            </Pressable>
          ) : null
        }
      />
      <ScreenTitle>{t('notifications')}</ScreenTitle>

      {/* No system prompt until the user taps Turn on (proposal: opt-in only). */}
      {!alertsEnabled ? (
        <View style={[styles.banner, { borderColor: c.accent, backgroundColor: c.surface }]}>
          <Txt size={14} style={{ flex: 1 }}>
            {t('alertsOff')}
          </Txt>
          <Pressable onPress={enableAlerts} style={[styles.turnOn, { backgroundColor: c.accent }]}>
            <Txt size={13} weight="700" color="accentText" fixed>
              {t('turnOn')}
            </Txt>
          </Pressable>
        </View>
      ) : null}

      <FlatList
        data={items}
        keyExtractor={(n) => n.id}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={refresh} tintColor={c.accent} colors={[c.accent]} />}
        ListEmptyComponent={loading ? undefined : <EmptyState icon="notifications-off-outline" text={t('noNotifications')} />}
        renderItem={({ item }) => {
          const read = isRead(item.id);
          return (
            <Pressable
              onPress={() => {
                markRead([item.id]);
                openRef(item.target);
              }}
              style={({ pressed }) => [styles.row, { borderBottomColor: c.border, opacity: pressed ? 0.7 : 1 }]}>
              <Ionicons
                name={ICONS[item.kind]}
                size={20}
                color={item.kind === 'breaking' ? c.accent : c.textMuted}
                style={{ marginTop: 2 }}
              />
              <View style={{ flex: 1 }}>
                <Txt size={14} weight={read ? '500' : '700'} lines={2}>
                  {item.kind === 'breaking' ? `${t('breaking')}: ` : ''}
                  {item.title}
                </Txt>
                <Txt size={11} color="textMuted" style={{ marginTop: 2 }}>
                  {ago(item.createdAt)}
                  {read ? '' : ` · ${t('unread')}`}
                </Txt>
              </View>
              {!read ? <View style={[styles.dot, { backgroundColor: c.accent }]} /> : null}
            </Pressable>
          );
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginHorizontal: 16,
    marginBottom: 8,
    padding: 12,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  turnOn: { paddingHorizontal: 14, height: 34, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center' },
  row: {
    flexDirection: 'row',
    gap: 12,
    paddingVertical: 12,
    marginHorizontal: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
    alignItems: 'flex-start',
  },
  dot: { width: 8, height: 8, borderRadius: 4, marginTop: 6 },
});
