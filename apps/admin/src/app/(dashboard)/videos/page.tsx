'use client';

import { Clapperboard, Eye, EyeOff, ExternalLink, Plus, Star, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';

import { useToast } from '@/components/toast';
import { Badge, Button, Card, cx, EmptyState, Field, Input, Modal, PageHeader, Select } from '@/components/ui';
import { parseYouTube, ytThumb } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { can } from '@/lib/permissions';
import { useStore } from '@/lib/store';
import type { CategoryId, VideoKind } from '@/lib/types';
import { useFormat } from '@/lib/use-format';

type Tab = 'video' | 'short' | 'hidden';

export default function VideosPage() {
  const { db, user, updateVideo, removeVideo } = useStore();
  const toast = useToast();
  const t = useT();
  const { ago, catName } = useFormat();
  const [tab, setTab] = useState<Tab>('video');
  const [adding, setAdding] = useState(false);
  const manage = can(user?.role, 'videos.manage');

  const rows = useMemo(
    () =>
      db.videos
        .filter((v) => (tab === 'hidden' ? v.hidden : !v.hidden && v.kind === tab))
        .sort((a, b) => Number(b.featured) - Number(a.featured) || Date.parse(b.addedAt) - Date.parse(a.addedAt)),
    [db.videos, tab],
  );

  const count = (t: Tab) => db.videos.filter((v) => (t === 'hidden' ? v.hidden : !v.hidden && v.kind === t)).length;

  return (
    <>
      <PageHeader
        title={t('nav_videos')}
        description={t('videosDesc')}
        actions={
          manage ? (
            <Button variant="primary" icon={<Plus className="size-4" />} onClick={() => setAdding(true)}>
              {t('addByUrl')}
            </Button>
          ) : null
        }
      />

      <div className="mb-4 flex rounded-lg border border-zinc-200 bg-white p-0.5 sm:w-fit">
        {(
          [
            ['video', 'tabVideos'],
            ['short', 'tabShorts'],
            ['hidden', 'tabHidden'],
          ] as const
        ).map(([k, label]) => (
          <button
            key={k}
            type="button"
            onClick={() => setTab(k)}
            className={cx(
              'flex-1 rounded-md px-3 py-1.5 text-xs font-semibold',
              tab === k ? 'bg-ink text-white' : 'text-zinc-600 hover:bg-zinc-100',
            )}
          >
            {t(label)} <span className="opacity-60">{count(k)}</span>
          </button>
        ))}
      </div>

      {rows.length ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {rows.map((v) => (
            <Card key={v.id} className="flex flex-col overflow-hidden">
              <a
                href={v.kind === 'short' ? `https://www.youtube.com/shorts/${v.youtubeId}` : `https://www.youtube.com/watch?v=${v.youtubeId}`}
                target="_blank"
                rel="noreferrer"
                className="group relative block aspect-video bg-zinc-100"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img loading="lazy" src={ytThumb(v.youtubeId)} alt="" className="h-full w-full object-cover" />
                <span className="absolute top-2 right-2 rounded bg-black/60 p-1 text-white opacity-0 transition group-hover:opacity-100">
                  <ExternalLink className="size-3.5" />
                </span>
                <div className="absolute top-2 left-2 flex gap-1">
                  {v.featured ? (
                    <Badge tone="amber">
                      <Star className="size-3" /> {t('featured')}
                    </Badge>
                  ) : null}
                  {v.kind === 'short' ? <Badge tone="blue">{t('short')}</Badge> : null}
                </div>
              </a>
              <div className="flex flex-1 flex-col gap-2 p-3">
                <p className="kn line-clamp-2 text-sm font-semibold">{v.title}</p>
                <div className="flex items-center gap-2 text-xs text-zinc-500">
                  <span>{v.origin === 'youtube_sync' ? t('synced') : t('addedHere')}</span>·<span>{ago(v.publishedAt ?? v.addedAt)}</span>
                </div>
                {manage ? (
                  <div className="mt-auto flex flex-wrap items-center gap-1.5 pt-2">
                    <Select
                      aria-label={t('colCategory')}
                      className="h-8 w-32 text-xs"
                      value={v.categoryId ?? ''}
                      onChange={(e) => updateVideo(v.id, { categoryId: (e.target.value || null) as CategoryId | null })}
                    >
                      <option value="">{t('noCategory')}</option>
                      {db.categories.map((c) => (
                        <option key={c.id} value={c.id}>
                          {catName(c)}
                        </option>
                      ))}
                    </Select>
                    <Button
                      size="sm"
                      variant="ghost"
                      icon={<Star className={cx('size-3.5', v.featured && 'fill-amber-400 text-amber-500')} />}
                      onClick={() => updateVideo(v.id, { featured: !v.featured })}
                    >
                      {v.featured ? t('unfeature') : t('feature')}
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      icon={v.hidden ? <Eye className="size-3.5" /> : <EyeOff className="size-3.5" />}
                      onClick={() => {
                        updateVideo(v.id, { hidden: !v.hidden });
                        toast(v.hidden ? t('tShownAgain') : t('tHidden'));
                      }}
                    >
                      {v.hidden ? t('show') : t('hide')}
                    </Button>
                    {v.origin === 'manual' ? (
                      <Button
                        size="sm"
                        variant="ghost"
                        className="text-red-700"
                        aria-label={t('remove')}
                        icon={<Trash2 className="size-3.5" />}
                        onClick={() => {
                          if (window.confirm(t('removeVideoConfirm'))) {
                            removeVideo(v.id);
                            toast(t('tRemoved'));
                          }
                        }}
                      />
                    ) : null}
                  </div>
                ) : null}
              </div>
            </Card>
          ))}
        </div>
      ) : (
        <Card>
          <EmptyState icon={<Clapperboard className="size-8" />} title={tab === 'hidden' ? t('nothingHidden') : t('noVideos')}>
            {tab === 'hidden' ? t('hiddenHint') : t('addHint')}
          </EmptyState>
        </Card>
      )}

      {adding ? <AddVideoModal onClose={() => setAdding(false)} defaultKind={tab === 'short' ? 'short' : 'video'} /> : null}
    </>
  );
}

function AddVideoModal({ onClose, defaultKind }: { onClose: () => void; defaultKind: VideoKind }) {
  const { db, addVideo } = useStore();
  const toast = useToast();
  const t = useT();
  const { catName } = useFormat();
  const [url, setUrl] = useState('');
  const [kind, setKind] = useState<VideoKind>(defaultKind);
  const [title, setTitle] = useState('');
  const [categoryId, setCategoryId] = useState<CategoryId | ''>('');
  const [error, setError] = useState('');
  const [fetching, setFetching] = useState(false);
  const parsed = parseYouTube(url);

  const onUrl = (value: string) => {
    setUrl(value);
    setError('');
    const p = parseYouTube(value);
    if (p?.kind === 'short') setKind('short');
  };

  // YouTube's oEmbed endpoint returns the public title without an API key.
  const fetchTitle = async () => {
    if (!parsed) return;
    setFetching(true);
    try {
      const watch = parsed.kind === 'short' ? `https://www.youtube.com/shorts/${parsed.id}` : `https://www.youtube.com/watch?v=${parsed.id}`;
      const r = await fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(watch)}`);
      if (!r.ok) throw new Error();
      const j = (await r.json()) as { title?: string };
      if (j.title) setTitle(j.title);
    } catch {
      setError(t('errFetchTitle'));
    } finally {
      setFetching(false);
    }
  };

  const submit = () => {
    if (!parsed) return setError(t('errLink'));
    if (!title.trim()) return setError(t('errTitle'));
    const res = addVideo({ youtubeId: parsed.id, kind, title: title.trim(), categoryId: categoryId || null });
    if (!res.ok) return setError(t(res.error ?? 'errLink'));
    toast(kind === 'short' ? t('tShortAdded') : t('tVideoAdded'));
    onClose();
  };

  return (
    <Modal
      open
      title={t('addYoutube')}
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose}>{t('cancel')}</Button>
          <Button variant="primary" onClick={submit}>
            {t('add')}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <Field label={t('youtubeLink')}>
          <Input autoFocus placeholder="https://www.youtube.com/watch?v=…" value={url} onChange={(e) => onUrl(e.target.value)} />
        </Field>
        {parsed ? (
          <div className="flex items-center gap-3 rounded-lg bg-zinc-50 p-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={ytThumb(parsed.id)} alt="" className="h-12 w-20 rounded object-cover" />
            <span className="font-mono text-xs text-zinc-600">ID {parsed.id}</span>
          </div>
        ) : null}
        <div className="grid grid-cols-2 gap-3">
          <Field label={t('type')}>
            <Select value={kind} onChange={(e) => setKind(e.target.value as VideoKind)}>
              <option value="video">{t('video')}</option>
              <option value="short">{t('short')}</option>
            </Select>
          </Field>
          <Field label={t('colCategory')}>
            <Select value={categoryId} onChange={(e) => setCategoryId(e.target.value as CategoryId | '')}>
              <option value="">{t('none')}</option>
              {db.categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {catName(c)}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <Field label={t('colTitle')}>
          <div className="flex gap-2">
            <Input className="kn" value={title} onChange={(e) => setTitle(e.target.value)} />
            <Button disabled={!parsed || fetching} onClick={fetchTitle}>
              {fetching ? t('fetching') : t('fetch')}
            </Button>
          </div>
        </Field>
        {error ? <p className="text-sm text-red-700">{error}</p> : null}
      </div>
    </Modal>
  );
}

