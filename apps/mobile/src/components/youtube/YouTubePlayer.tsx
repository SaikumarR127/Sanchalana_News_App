import { useEffect, useMemo, useRef, useState, type ComponentType, type Ref } from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import { WebView, type WebViewProps } from 'react-native-webview';

import { PLAYER_ORIGIN, playerHtml, type YouTubePlayerProps } from './types';

// react-native-webview 14's class typings collapse to `never` under TypeScript 6; use a typed alias.
type WebViewHandle = { injectJavaScript: (script: string) => void };
const Web = WebView as unknown as ComponentType<WebViewProps & { ref?: Ref<WebViewHandle> }>;

export function YouTubePlayer({ videoId, paused = false, loop = false, controls = true, muted = false, style }: YouTubePlayerProps) {
  const ref = useRef<WebViewHandle>(null);
  // Build the page once per video; later play/pause changes go through injected commands.
  const [autoplay] = useState(!paused);
  const html = useMemo(
    () => playerHtml(videoId, { loop, controls, autoplay, muted }),
    [videoId, loop, controls, autoplay, muted],
  );

  useEffect(() => {
    ref.current?.injectJavaScript(`window.sanchalanaCmd && window.sanchalanaCmd('${paused ? 'pause' : 'play'}'); true;`);
  }, [paused]);

  return (
    <View style={[styles.box, style]}>
      <Web
        ref={ref}
        source={{ html, baseUrl: PLAYER_ORIGIN }}
        originWhitelist={['*']}
        javaScriptEnabled
        allowsInlineMediaPlayback
        mediaPlaybackRequiresUserAction={false}
        allowsFullscreenVideo
        scrollEnabled={false}
        bounces={false}
        style={styles.web}
        // Links tapped inside the player (YouTube logo, channel name) open outside the app
        // instead of replacing the player page.
        onShouldStartLoadWithRequest={(req) => {
          if (req.isTopFrame === false || req.url.startsWith(PLAYER_ORIGIN) || req.url === 'about:blank') {
            return true;
          }
          Linking.openURL(req.url);
          return false;
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  box: { backgroundColor: '#000', overflow: 'hidden' },
  web: { flex: 1, backgroundColor: '#000' },
});
