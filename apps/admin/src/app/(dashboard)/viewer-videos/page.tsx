'use client';

import { Video } from 'lucide-react';
import { useEffect, useState } from 'react';

import { RequirePermission } from '@/components/RequirePermission';
import { useToast } from '@/components/toast';
import { Button, Card, cx, EmptyState, Modal, PageHeader } from '@/components/ui';
import { useT } from '@/lib/i18n';
import { useStore } from '@/lib/store';
import { staffFetch } from '@/lib/supabase';
import type { ViewerVideo } from '@/lib/types';
import { useFormat } from '@/lib/use-format';

export default function ViewerVideosPage() {
  const { db } = useStore();
  const t = useT();
  const { ago } = useFormat();
  const [filter, setFilter] = useState<ViewerVideo['status']>('pending');
  const [watching, setWatching] = useState<ViewerVideo | null>(null);
  const rows = db.viewerVideos.filter((v) => v.status === filter);

  return (
    <RequirePermission permission="videos.manage">
      <PageHeader title={t('nav_viewerVideos')} description={t('vvDesc')} />

      <div className="mb-4 flex rounded-lg border border-zinc-200 bg-white p-0.5 sm:w-fit">
        {(['pending', 'approved'] as const).map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => setFilter(s)}
            className={cx(
              'flex-1 rounded-md px-3 py-1.5 text-xs font-semibold whitespace-nowrap',
              filter === s ? 'bg-ink text-white' : 'text-zinc-600 hover:bg-zinc-100',
            )}
          >
            {t(`vv_${s}`)} <span className="opacity-60">{db.viewerVideos.filter((v) => v.status === s).length}</span>
          </button>
        ))}
      </div>

      <Card>
        {rows.length ? (
          <ul className="divide-y divide-zinc-100">
            {rows.map((v) => (
              <li key={v.id} className="flex items-center gap-4 px-5 py-4">
                <Poster src={v.poster} />
                <div className="min-w-0 flex-1">
                  <div className="kn text-sm font-semibold break-words">{v.title}</div>
                  <div className="mt-0.5 text-xs break-all text-zinc-500">
                    {v.kyc?.name || v.sender || t('vvDeletedAccount')} · {ago(v.publishedAt ?? v.createdAt)}
                  </div>
                </div>
                <Button size="sm" variant={v.status === 'pending' ? 'primary' : 'secondary'} onClick={() => setWatching(v)}>
                  {v.status === 'pending' ? t('vvReview') : t('vvWatch')}
                </Button>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState icon={<Video className="size-8" />} title={t('vvNone')} />
        )}
      </Card>

      {watching ? <WatchModal video={watching} onClose={() => setWatching(null)} /> : null}
    </RequirePermission>
  );
}

function Poster({ src }: { src: string }) {
  return (
    <div className="flex h-14 w-24 shrink-0 items-center justify-center overflow-hidden rounded bg-zinc-900 text-zinc-500">
      {/* eslint-disable-next-line @next/next/no-img-element -- an inline data: image */}
      {src ? <img src={src} alt="" className="h-full w-full object-contain" /> : <Video className="size-5" />}
    </div>
  );
}

/** The server sends the file in pieces (api/viewer-videos/[id]/[part]). */
async function loadVideo(id: string) {
  const parts: Blob[] = [];
  let got = 0;
  let size = 1;
  while (got < size) {
    const res = await staffFetch(`/viewer-videos/${id}/${parts.length}`);
    size = Number(res.headers.get('x-video-size'));
    const part = await res.blob();
    got += part.size;
    parts.push(part);
  }
  return new Blob(parts, { type: parts[0].type });
}

/** Deciding happens here, next to the video, so nothing is accepted from the list unseen. */
function WatchModal({ video, onClose }: { video: ViewerVideo; onClose: () => void }) {
  const { acceptViewerVideo, deleteViewerVideo } = useStore();
  const toast = useToast();
  const t = useT();
  const [src, setSrc] = useState('');
  const [error, setError] = useState('');

  // The file is private and a <video> can't send the staff session, so it is fetched first.
  useEffect(() => {
    let url = '';
    let closed = false;
    loadVideo(video.id)
      .then((b) => {
        if (closed) return;
        url = URL.createObjectURL(b);
        setSrc(url);
      })
      .catch((e: Error) => !closed && setError(e.message));
    return () => {
      closed = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [video.id]);

  const waiting = video.status === 'pending';
  const unplayable = () => {
    setSrc('');
    setError(t('vvUnplayable'));
  };
  const remove = () => {
    if (!window.confirm(t('vvConfirmDelete', { title: video.title }))) return;
    deleteViewerVideo(video.id);
    toast(t('tVvDeleted'));
    onClose();
  };

  return (
    <Modal
      open
      wide
      title={video.title}
      onClose={onClose}
      footer={
        <>
          <Button variant="danger" onClick={remove}>
            {waiting ? t('vvReject') : t('vvDelete')}
          </Button>
          {waiting ? (
            <Button
              variant="primary"
              disabled={!src}
              onClick={() => {
                acceptViewerVideo(video.id);
                toast(t('tVvAccepted'));
                onClose();
              }}
            >
              {t('vvAccept')}
            </Button>
          ) : null}
        </>
      }
    >
      {src ? (
        <video
          src={src}
          controls
          autoPlay
          playsInline
          className="max-h-[60vh] w-full rounded-lg bg-black"
          // Sound without a picture: a format this browser can't show, so it must not be accepted unseen.
          onLoadedMetadata={(e) => !e.currentTarget.videoWidth && unplayable()}
          onError={unplayable}
        />
      ) : (
        <div className="flex h-48 items-center justify-center text-sm text-zinc-500" role={error ? 'alert' : 'status'}>
          {error ? t('vvLoadFailed', { msg: error }) : t('vvLoading')}
        </div>
      )}
      <p className="mt-3 text-xs break-all text-zinc-500">{video.sender || t('vvDeletedAccount')}</p>
      {video.kyc ? (
        <p className="kn mt-1 text-xs break-words text-zinc-500">
          {video.kyc.name} · +91 {video.kyc.phone} · {t(video.kyc.idType === 'pan' ? 'vvPan' : 'vvAadhaar', { last4: video.kyc.idLast4 })}
        </p>
      ) : null}
    </Modal>
  );
}
