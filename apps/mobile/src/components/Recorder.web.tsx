import { createElement, useEffect, useRef, useState, type ChangeEvent, type RefObject, type SyntheticEvent } from 'react';
import { ActivityIndicator, StyleSheet, TextInput, View } from 'react-native';

import { sendViewerVideo } from '@/data/api';
import { useT, useTheme } from '@/hooks/ui';
import { radius } from '@/theme/colors';

import { PillButton, PrimaryButton } from './chrome';
import { EmptyState } from './content';
import { Txt } from './Txt';

const MB = 1024 * 1024;
// Same limit as MAX_BYTES in apps/admin/src/lib/viewer-video-server.ts.
const MAX_BYTES = 50 * MB;
// Stops a little early: the last piece arrives after the recorder is told to stop.
const STOP_BYTES = MAX_BYTES - 3 * MB;
// About 8 MB a minute, so roughly 6 minutes fit.
const QUALITY = { videoBitsPerSecond: 1_000_000, audioBitsPerSecond: 64_000 };
// MP4 plays everywhere; browsers that can't record it fall back to WebM.
const TYPES = ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/webm;codecs=vp8,opus', 'video/webm', 'video/mp4'];

// What phone galleries hold. MOV (iPhone) is the same container family as MP4 and plays as one.
const GALLERY: Record<string, string> = {
  'video/mp4': 'video/mp4',
  'video/quicktime': 'video/mp4',
  'video/x-m4v': 'video/mp4',
  'video/webm': 'video/webm',
};

type Clip = { file: Blob; url: string; poster: string };

/** Records a video in the browser or takes one from the gallery, lets the reader watch it back, and sends it for review. */
export function Recorder() {
  const { c } = useTheme();
  const t = useT();
  const [phase, setPhase] = useState<'idle' | 'ready' | 'recording' | 'review' | 'sending' | 'sent'>('idle');
  const [facing, setFacing] = useState<'environment' | 'user'>('environment');
  const [seconds, setSeconds] = useState(0);
  const [bytes, setBytes] = useState(0);
  const [clip, setClip] = useState<Clip | null>(null);
  const [title, setTitle] = useState('');
  const [error, setError] = useState('');
  const live = useRef<HTMLVideoElement | null>(null);
  const picker = useRef<HTMLInputElement | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const closed = useRef(false);

  const closeCamera = () => {
    stream.current?.getTracks().forEach((track) => track.stop());
    stream.current = null;
  };

  // Leaving the screen must switch the camera off, even in the middle of a recording.
  useEffect(() => {
    closed.current = false;
    return () => {
      closed.current = true;
      if (recorder.current?.state === 'recording') recorder.current.stop();
      closeCamera();
    };
  }, []);
  const url = clip?.url;
  useEffect(() => {
    // "Record again" brings the live view back as a new element.
    if (!url && live.current) live.current.srcObject = stream.current;
    return () => void (url && URL.revokeObjectURL(url));
  }, [url]);

  const openCamera = async (side: 'environment' | 'user') => {
    setError('');
    closeCamera();
    try {
      const s = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: side, width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: true,
      });
      if (closed.current) return s.getTracks().forEach((track) => track.stop());
      stream.current = s;
      if (live.current) live.current.srcObject = s;
      setFacing(side);
      setClip(null);
      setSeconds(0);
      setBytes(0);
      setPhase('ready');
    } catch {
      setPhase('idle');
      setError(t('cameraBlocked'));
    }
  };

  const record = () => {
    const mimeType = typeof MediaRecorder === 'undefined' ? undefined : TYPES.find((x) => MediaRecorder.isTypeSupported(x));
    if (!mimeType || !stream.current) return setError(t('recordUnsupported'));
    const rec = new MediaRecorder(stream.current, { mimeType, ...QUALITY });
    const poster = still(live.current);
    const parts: Blob[] = [];
    const tick = setInterval(() => setSeconds((n) => n + 1), 1000);
    let size = 0;
    rec.ondataavailable = (e) => {
      parts.push(e.data);
      size += e.data.size;
      setBytes(size);
      if (size >= STOP_BYTES && rec.state === 'recording') rec.stop();
    };
    rec.onstop = () => {
      clearInterval(tick);
      closeCamera();
      if (closed.current) return;
      const file = new Blob(parts, { type: mimeType.split(';')[0] });
      if (!file.size) {
        // Safari saves nothing at all when the microphone is silent, e.g. during a phone call.
        setPhase('idle');
        return setError(t('recordEmpty'));
      }
      setClip({ file, url: URL.createObjectURL(file), poster });
      setPhase('review');
    };
    recorder.current = rec;
    rec.start(1000); // a piece every second, to know the size so far
    setPhase('recording');
  };

  const choose = (e: ChangeEvent<HTMLInputElement>) => {
    const picked = e.target.files?.[0];
    if (!picked) return;
    const type = GALLERY[picked.type];
    const problem = !type ? 'videoUnreadable' : picked.size > MAX_BYTES ? 'videoTooBig' : null;
    if (problem) setError(t(problem));
    else {
      setError('');
      const file = picked.slice(0, picked.size, type);
      setClip({ file, url: URL.createObjectURL(file), poster: '' });
      setPhase('review');
    }
    e.target.value = ''; // so the same file can be picked again
  };

  const addPoster = (video: HTMLVideoElement) => {
    const poster = clip && !clip.poster ? still(video) : '';
    if (poster) setClip((now) => (now && now === clip ? { ...now, poster } : now));
  };

  /** The phone can't show this file, so the newsroom probably can't either. */
  const unreadable = () => {
    setClip(null);
    setPhase('idle');
    setError(t('videoUnreadable'));
  };

  const send = async () => {
    if (!clip) return;
    setPhase('sending');
    setError('');
    try {
      await sendViewerVideo({ title: title.trim(), poster: clip.poster, file: clip.file });
      setPhase('sent');
    } catch (e) {
      // The recording is kept, so the reader can try again.
      const reason = (e as Error).message;
      setError(
        t(
          reason === 'limit'
            ? 'recordLimit'
            : reason === 'signed_out'
              ? 'recordSignIn'
              : reason === 'kyc'
                ? 'kycRejected'
              : reason === 'too_big'
                ? 'videoTooBig'
                : 'reportFailed',
        ),
      );
      setPhase('review');
    }
  };

  if (phase === 'sent') return <EmptyState icon="checkmark-circle" text={t('recordThanks')} />;

  return (
    <View style={styles.page}>
      {createElement('input', { ref: picker, type: 'file', accept: 'video/*', onChange: choose, hidden: true })}
      <View style={[styles.stage, phase === 'idle' && { height: 160 }]}>
        {clip ? (
          createElement('video', {
            src: `${clip.url}#t=0.1`, // makes iPhones draw the first frame before Play is pressed
            controls: true,
            playsInline: true,
            preload: 'auto',
            style: VIDEO,
            onLoadedMetadata: (e: SyntheticEvent<HTMLVideoElement>) => !e.currentTarget.videoWidth && unreadable(),
            onError: unreadable,
            // A gallery video gets its thumbnail from the first frame shown here.
            onTimeUpdate: (e: SyntheticEvent<HTMLVideoElement>) => addPoster(e.currentTarget),
            onLoadedData: (e: SyntheticEvent<HTMLVideoElement>) => addPoster(e.currentTarget),
          })
        ) : (
          <LiveView video={live} />
        )}
        {phase === 'recording' ? (
          <View style={[styles.timer, { backgroundColor: c.accent }]}>
            <Txt size={12} weight="800" color="accentText" fixed>
              ● {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')} · {Math.round(bytes / MB)} / 50 MB
            </Txt>
          </View>
        ) : null}
      </View>

      {error ? (
        <Txt size={13} color="danger" accessibilityRole="alert">
          {error}
        </Txt>
      ) : null}

      {phase === 'idle' ? (
        <>
          <Txt color="textMuted">{t('recordIntro')}</Txt>
          <PrimaryButton label={t('openCamera')} onPress={() => void openCamera(facing)} />
          <View style={styles.row}>
            <PillButton icon="images-outline" label={t('chooseVideo')} onPress={() => picker.current?.click()} />
          </View>
        </>
      ) : phase === 'ready' ? (
        <>
          <PrimaryButton label={t('startRecording')} onPress={record} />
          <View style={styles.row}>
            <PillButton
              icon="camera-reverse-outline"
              label={t('switchCamera')}
              onPress={() => void openCamera(facing === 'user' ? 'environment' : 'user')}
            />
          </View>
        </>
      ) : phase === 'recording' ? (
        <PrimaryButton label={t('stopRecording')} onPress={() => recorder.current?.stop()} />
      ) : (
        <>
          <TextInput
            value={title}
            onChangeText={setTitle}
            maxLength={120}
            placeholder={t('recordTitle')}
            accessibilityLabel={t('recordTitle')}
            placeholderTextColor={c.textFaint}
            editable={phase === 'review'}
            style={[styles.input, { color: c.text, borderColor: c.border, backgroundColor: c.surface }]}
          />
          <Txt size={12} color="textMuted">
            {t('recordConsent')}
          </Txt>
          {phase === 'sending' ? (
            <View style={styles.row} accessibilityRole="progressbar">
              <ActivityIndicator color={c.accent} />
              <Txt color="textMuted">{t('recordSending')}</Txt>
            </View>
          ) : (
            <>
              <PrimaryButton label={t('sendVideo')} onPress={() => void send()} disabled={!title.trim()} />
              <View style={styles.row}>
                <PillButton icon="refresh" label={t('recordAgain')} onPress={() => void openCamera(facing)} />
                <PillButton icon="images-outline" label={t('chooseVideo')} onPress={() => picker.current?.click()} />
              </View>
            </>
          )}
        </>
      )}
    </View>
  );
}

/** What the camera sees. Muted, or the microphone would feed back through the speaker. */
function LiveView({ video }: { video: RefObject<HTMLVideoElement | null> }) {
  return createElement('video', { ref: video, autoPlay: true, playsInline: true, muted: true, style: VIDEO });
}

/** A small still of what the camera sees, used as the video's thumbnail. */
function still(video: HTMLVideoElement | null) {
  if (!video?.videoWidth || video.readyState < 2) return ''; // no frame to draw yet
  const canvas = document.createElement('canvas');
  const scale = 320 / Math.max(video.videoWidth, video.videoHeight);
  canvas.width = Math.round(video.videoWidth * scale);
  canvas.height = Math.round(video.videoHeight * scale);
  canvas.getContext('2d')?.drawImage(video, 0, 0, canvas.width, canvas.height);
  const url = canvas.toDataURL('image/jpeg', 0.6);
  return url.length <= 60000 ? url : ''; // the database's limit
}

const VIDEO = { width: '100%', height: '100%', objectFit: 'contain', display: 'block' } as const;

const styles = StyleSheet.create({
  page: { padding: 16, gap: 12, width: '100%', maxWidth: 560, alignSelf: 'center' },
  stage: { width: '100%', height: 420, borderRadius: radius.md, overflow: 'hidden', backgroundColor: '#000' },
  timer: { position: 'absolute', top: 12, left: 12, paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.pill },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: 10 },
  input: { height: 46, borderRadius: radius.md, borderWidth: 1, paddingHorizontal: 12, fontSize: 14 },
});
