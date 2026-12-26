import type { StyleProp, ViewStyle } from 'react-native';

export type YouTubePlayerProps = {
  videoId: string;
  /** Controlled play state; toggling sends play/pause to the player. */
  paused?: boolean;
  loop?: boolean;
  /** Show YouTube's own controls (off for Shorts, where taps toggle pause). */
  controls?: boolean;
  /** Start muted: browsers only autoplay muted video. The viewer can unmute in YouTube's controls. */
  muted?: boolean;
  style?: StyleProp<ViewStyle>;
};

// YouTube needs a referrer/origin for embedded playback (otherwise error 152/153).
export const PLAYER_ORIGIN = 'https://sanchalananews.com';

export function playerHtml(
  videoId: string,
  { loop, controls, autoplay, muted = false }: { loop: boolean; controls: boolean; autoplay: boolean; muted?: boolean },
) {
  const vars = {
    autoplay: autoplay ? 1 : 0,
    mute: muted ? 1 : 0,
    playsinline: 1,
    rel: 0,
    controls: controls ? 1 : 0,
    loop: loop ? 1 : 0,
    playlist: loop ? videoId : undefined,
    origin: PLAYER_ORIGIN,
  };
  return `<!DOCTYPE html><html><head>
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1">
<style>html,body{margin:0;height:100%;background:#000;overflow:hidden}#p{position:absolute;top:0;left:0;width:100%;height:100%}</style>
</head><body><div id="p"></div>
<script>
var player, wantPlay = ${autoplay ? 'true' : 'false'};
function post(m){ if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(m); }
function onYouTubeIframeAPIReady(){
  player = new YT.Player('p', {
    videoId: '${videoId}',
    playerVars: ${JSON.stringify(vars)},
    events: {
      onReady: function(e){ if (wantPlay) e.target.playVideo(); post('ready'); },
      onStateChange: function(e){ post('state:' + e.data); },
      onError: function(e){ post('error:' + e.data); }
    }
  });
}
window.sanchalanaCmd = function(c){
  wantPlay = c === 'play';
  if (!player || !player.playVideo) return;
  if (c === 'play') player.playVideo(); else player.pauseVideo();
};
</script>
<script src="https://www.youtube.com/iframe_api"></script>
</body></html>`;
}
