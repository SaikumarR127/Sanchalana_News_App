import Ionicons from '@expo/vector-icons/Ionicons';
import { Tabs } from 'expo-router';
import type { ColorValue } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { SideRail } from '@/components/SideRail';
import { useIsWide, useT, useTheme } from '@/hooks/ui';

type IconName = keyof typeof Ionicons.glyphMap;

type IconProps = { color: ColorValue; focused: boolean; size: number };

function TabIcon({ color, focused, size, active, inactive }: IconProps & { active: IconName; inactive: IconName }) {
  return <Ionicons name={focused ? active : inactive} size={Math.min(size, 22)} color={color as string} />;
}

const icon = (active: IconName, inactive: IconName) =>
  function TabBarIcon(p: IconProps) {
    return <TabIcon {...p} active={active} inactive={inactive} />;
  };

export default function TabsLayout() {
  const { c } = useTheme();
  const t = useT();
  const insets = useSafeAreaInsets();
  const wide = useIsWide();
  return (
    <Tabs
      // Wide screens: the tabs become a rail on the left (components/SideRail.tsx).
      tabBar={wide ? (props) => <SideRail {...props} /> : undefined}
      screenOptions={{
        tabBarPosition: wide ? 'left' : 'bottom',
        headerShown: false,
        tabBarActiveTintColor: c.accent,
        tabBarInactiveTintColor: c.textMuted,
        // Taller than the default so Kannada labels are not clipped.
        tabBarStyle: {
          backgroundColor: c.surface,
          borderTopColor: c.border,
          height: 62 + insets.bottom,
          paddingTop: 4,
          paddingBottom: insets.bottom + 4,
        },
        tabBarItemStyle: { paddingVertical: 2 },
        tabBarLabelStyle: { fontSize: 11, lineHeight: 16, fontWeight: '600', flexShrink: 0 },
      }}>
      <Tabs.Screen name="index" options={{ title: t('tabHome'), tabBarIcon: icon('home', 'home-outline') }} />
      <Tabs.Screen name="news" options={{ title: t('tabNews'), tabBarIcon: icon('newspaper', 'newspaper-outline') }} />
      <Tabs.Screen
        name="shorts"
        options={{ title: t('tabShorts'), tabBarIcon: icon('play-circle', 'play-circle-outline') }}
      />
      <Tabs.Screen
        name="profile"
        options={{ title: t('tabProfile'), tabBarIcon: icon('person-circle', 'person-circle-outline') }}
      />
    </Tabs>
  );
}
