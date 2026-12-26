import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { Platform, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme } from '@/hooks/ui';
import { siteOrigin } from '@/state/auth';
import { radius } from '@/theme/colors';

type Props = {
  uri: string | null | undefined;
  style?: StyleProp<ViewStyle>;
  aspect?: number;
  play?: boolean;
  rounded?: number;
  /** Shown small (list rows): fetch a 256px copy instead of the 1080px one. */
  small?: boolean;
};

/**
 * Cover photos in Supabase Storage are often full-size uploads (2 MB+). Vercel's image
 * resizer (`images` in the root vercel.json) serves a small cached WebP copy instead.
 * Local dev has no resizer, so it keeps the original there.
 */
function resized(uri: string, small?: boolean) {
  if (!/^https:\/\/[a-z0-9]+\.supabase\.co\/storage\/v1\/object\/public\//.test(uri)) return uri;
  if (Platform.OS === 'web' && /^(localhost|127\.0\.0\.1|192\.168\.)/.test(window.location.hostname)) return uri;
  return `${siteOrigin()}/_vercel/image?url=${encodeURIComponent(uri)}&w=${small ? 256 : 1080}&q=75`;
}

export function Thumb({ uri, style, aspect, play, rounded = radius.md, small }: Props) {
  const { c } = useTheme();
  return (
    <View
      style={[
        { backgroundColor: c.placeholder, borderRadius: rounded, overflow: 'hidden' },
        aspect ? { aspectRatio: aspect } : null,
        style,
      ]}>
      {uri ? (
        <Image source={{ uri: resized(uri, small) }} style={StyleSheet.absoluteFill} contentFit="cover" transition={150} />
      ) : (
        <View style={styles.center}>
          <Ionicons name="image-outline" size={22} color={c.textFaint} />
        </View>
      )}
      {play ? (
        <View style={styles.center} pointerEvents="none">
          <View style={styles.playBubble}>
            <Ionicons name="play" size={18} color="#fff" style={{ marginLeft: 2 }} />
          </View>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  center: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  playBubble: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(0,0,0,0.6)',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
