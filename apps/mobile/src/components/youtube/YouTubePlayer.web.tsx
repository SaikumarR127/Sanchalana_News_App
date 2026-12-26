import { createElement, useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { PLAYER_ORIGIN, type YouTubePlayerProps } from './types';

// Browser preview: a plain YouTube iframe, controlled through its postMessage API.
export function YouTubePlayer({ videoId, paused = false, loop = false, controls = true, muted = false, style }: YouTubePlayerProps) {
  const frame = useRef<HTMLIFrameElement | null>(null);
  // Autoplay is decided once, when the player mounts; later changes go through postMessage.
  const [startPaused] = useState(paused);

  useEffect(() => {
    frame.current?.contentWindow?.postMessage(
      JSON.stringify({ event: 'command', func: paused ? 'pauseVideo' : 'playVideo', args: [] }),
      '*',
    );
  }, [paused]);

  const params = new URLSearchParams({
    autoplay: startPaused ? '0' : '1',
    mute: muted ? '1' : '0',
    playsinline: '1',
    rel: '0',
    controls: controls ? '1' : '0',
    enablejsapi: '1',
    origin: typeof window !== 'undefined' ? window.location.origin : PLAYER_ORIGIN,
    ...(loop ? { loop: '1', playlist: videoId } : {}),
  });

  return (
    <View style={[styles.box, style]}>
      {createElement('iframe', {
        ref: frame,
        src: `https://www.youtube.com/embed/${videoId}?${params.toString()}`,
        title: 'YouTube video player',
        allow: 'autoplay; encrypted-media; picture-in-picture; fullscreen',
        allowFullScreen: true,
        style: { border: 0, width: '100%', height: '100%' },
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { backgroundColor: '#000', overflow: 'hidden' },
});
