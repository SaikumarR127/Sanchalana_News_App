import Ionicons from '@expo/vector-icons/Ionicons';
import type { BottomTabBarProps } from 'expo-router/tabs';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useT, useTheme } from '@/hooks/ui';
import { radius } from '@/theme/colors';

import { BrandMark } from './BrandMark';
import { Txt } from './Txt';

type IconName = keyof typeof Ionicons.glyphMap;

const ICONS: Record<string, IconName> = {
  index: 'home',
  news: 'newspaper',
  shorts: 'play-circle',
  profile: 'person-circle',
};

const COLLAPSED = 72;
const EXPANDED = 220;

/**
 * Wide screens: the tabs as a slim icon rail on the left. Pointing at it (or moving
 * focus into it with a keyboard) slides it open over the page with labels.
 */
export function SideRail({ state, descriptors, emitter, navigateToTab }: BottomTabBarProps) {
  const { c } = useTheme();
  const t = useT();
  const insets = useSafeAreaInsets();
  const [open, setOpen] = useState(false);

  const item = (key: string, label: string, icon: IconName, active: boolean, onPress: () => void) => (
    <Pressable
      key={key}
      accessibilityRole="tab"
      accessibilityLabel={label}
      accessibilityState={{ selected: active }}
      onPress={onPress}
      onFocus={() => setOpen(true)}
      onBlur={() => setOpen(false)}
      style={({ hovered }) => [
        styles.item,
        open && styles.itemOpen,
        active ? { backgroundColor: c.text } : hovered && { backgroundColor: c.surfaceAlt },
      ]}>
      <Ionicons name={icon} size={20} color={active ? c.background : c.text} />
      {open ? (
        <Txt size={14} weight={active ? '800' : '600'} fixed lines={1} style={{ color: active ? c.background : c.text }}>
          {label}
        </Txt>
      ) : null}
    </Pressable>
  );

  return (
    // The outer box keeps the page out from under the collapsed rail; the panel opens over the page.
    <View style={{ width: COLLAPSED, zIndex: 10 }}>
      <View
        onPointerEnter={() => setOpen(true)}
        onPointerLeave={() => setOpen(false)}
        style={[
          styles.panel,
          {
            width: open ? EXPANDED : COLLAPSED,
            paddingTop: insets.top + 16,
            paddingBottom: insets.bottom + 16,
            backgroundColor: c.surface,
            borderRightColor: c.border,
          },
          open && styles.panelOpen,
        ]}>
        <View style={[styles.brand, open && styles.itemOpen]}>
          <BrandMark size={36} />
          {open ? (
            <Txt size={14} weight="800" fixed lines={2} style={{ flex: 1 }}>
              {t('appName')}
            </Txt>
          ) : null}
        </View>
        <View style={styles.items}>
          {state.routes.map((route, i) => {
            const active = state.index === i;
            const label = descriptors[route.key].options.title ?? route.name;
            return item(route.key, label, ICONS[route.name] ?? 'ellipse', active, () => {
              const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
              if (!active && !event.defaultPrevented) navigateToTab(route.key);
            });
          })}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    paddingHorizontal: 12,
    borderRightWidth: StyleSheet.hairlineWidth,
    gap: 28,
  },
  panelOpen: { shadowColor: '#000', shadowOpacity: 0.45, shadowRadius: 24, shadowOffset: { width: 8, height: 0 }, elevation: 12 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 10, alignSelf: 'center' },
  items: { gap: 8 },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 14,
    width: 48,
    height: 48,
    borderRadius: radius.pill,
    alignSelf: 'center',
  },
  itemOpen: { width: '100%', justifyContent: 'flex-start', paddingHorizontal: 14, alignSelf: 'stretch' },
});
