import type { ComponentType } from 'react';
import { View } from 'react-native';
import { WebView, type WebViewProps } from 'react-native-webview';

import { siteOrigin } from '@/state/auth';

// Same typing workaround as youtube/YouTubePlayer.tsx.
const Web = WebView as unknown as ComponentType<WebViewProps>;

/** Plays a viewer video (see ClipPlayer.web.tsx for why it is downloaded whole). */
export function ClipPlayer({ url }: { url: string }) {
  const html = `<!DOCTYPE html><meta name="viewport" content="width=device-width,initial-scale=1">
<style>html,body{margin:0;height:100%;background:#000}video{width:100%;height:100%;object-fit:contain}</style>
<video controls autoplay playsinline></video>
<script>(async function(){var parts=[],got=0,size=1;while(got<size){var r=await fetch(${JSON.stringify(url)}+'/'+parts.length);if(!r.ok)return;
size=Number(r.headers.get('x-video-size'));var b=await r.blob();got+=b.size;parts.push(b)}
document.querySelector('video').src=URL.createObjectURL(new Blob(parts,{type:parts[0].type}))})()</script>`;
  return (
    <View style={{ width: '100%', height: 460, backgroundColor: '#000' }}>
      <Web
        source={{ html, baseUrl: siteOrigin() }}
        originWhitelist={['*']}
        javaScriptEnabled
        allowsInlineMediaPlayback
        mediaPlaybackRequiresUserAction={false}
        scrollEnabled={false}
        style={{ flex: 1, backgroundColor: '#000' }}
      />
    </View>
  );
}
