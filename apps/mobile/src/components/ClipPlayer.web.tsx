import { createElement, useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { useT } from '@/hooks/ui';

import { Txt } from './Txt';

/** The server sends the file in pieces small enough for the CDN to cache. */
async function load(url: string) {
  const parts: Blob[] = [];
  let got = 0;
  let size = 1;
  while (got < size) {
    const res = await fetch(`${url}/${parts.length}`);
    if (!res.ok) throw new Error(String(res.status));
    size = Number(res.headers.get('x-video-size'));
    const part = await res.blob();
    got += part.size;
    parts.push(part);
  }
  return new Blob(parts, { type: parts[0].type });
}

/** Plays a viewer video. It is downloaded whole first: the CDN can't cache the partial requests <video> makes by itself. */
export function ClipPlayer({ url }: { url: string }) {
  const t = useT();
  const [src, setSrc] = useState('');
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let blobUrl = '';
    let closed = false;
    load(url)
      .then((b) => {
        if (closed) return;
        blobUrl = URL.createObjectURL(b);
        setSrc(blobUrl);
      })
      .catch(() => !closed && setFailed(true));
    return () => {
      closed = true;
      if (blobUrl) URL.revokeObjectURL(blobUrl);
    };
  }, [url]);

  return (
    <View style={styles.box}>
      {failed ? (
        <Txt style={{ color: '#fff' }}>{t('clipFailed')}</Txt>
      ) : src ? (
        createElement('video', {
          src,
          controls: true,
          autoPlay: true,
          playsInline: true,
          onError: () => setFailed(true),
          style: { width: '100%', height: '100%', objectFit: 'contain' },
        })
      ) : (
        <ActivityIndicator color="#fff" />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { width: '100%', height: 460, backgroundColor: '#000', alignItems: 'center', justifyContent: 'center' },
});
