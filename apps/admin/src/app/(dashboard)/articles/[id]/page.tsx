'use client';

import { ArrowLeft, ExternalLink, ImageOff, Trash2, X, Zap } from 'lucide-react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useState } from 'react';

import { ArticleStatusBadge, isBreakingLive } from '@/components/content';
import { useToast } from '@/components/toast';
import { Badge, Button, Card, CardHeader, EmptyState, Field, Input, Select, Textarea, Toggle } from '@/components/ui';
import { ytThumb } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { can, canEditArticle } from '@/lib/permissions';
import { useStore } from '@/lib/store';
import type { Article, CategoryId } from '@/lib/types';
import { useFormat } from '@/lib/use-format';

export default function ArticleEditorPage() {
  const { id } = useParams<{ id: string }>();
  const { db } = useStore();
  const t = useT();
  const article = db.articles.find((a) => a.id === id);

  if (!article) {
    return (
      <Card>
        <EmptyState icon={<ImageOff className="size-8" />} title={t('articleNotFound')}>
          <Link href="/articles" className="text-accent">
            {t('backToArticles')}
          </Link>
        </EmptyState>
      </Card>
    );
  }
  // Re-mount the form when switching articles so local edits never leak across.
  return <Editor key={article.id} article={article} />;
}

const toText = (body: string[]) => body.join('\n\n');
const toBody = (text: string) =>
  text
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);

function Editor({ article }: { article: Article }) {
  const { db, user, saveArticle, setArticleStatus, setBreaking, deleteArticle } = useStore();
  const router = useRouter();
  const toast = useToast();
  const t = useT();
  const { ago, date, catName, hours: hoursLabel } = useFormat();
  const role = user?.role;
  const editable = canEditArticle(role, user?.id, article);
  const canPublish = can(role, 'articles.publish');

  const [form, setForm] = useState({
    title: article.title,
    summary: article.summary,
    bodyText: toText(article.body),
    categoryId: article.categoryId,
    author: article.author,
    coverUrl: article.coverUrl ?? '',
    relatedVideoIds: article.relatedVideoIds,
  });
  const [hours, setHours] = useState(db.settings.breakingDefaultHours);

  const dirty =
    form.title !== article.title ||
    form.summary !== article.summary ||
    form.bodyText !== toText(article.body) ||
    form.categoryId !== article.categoryId ||
    form.author !== article.author ||
    form.coverUrl !== (article.coverUrl ?? '') ||
    form.relatedVideoIds.join() !== article.relatedVideoIds.join();

  const problems = [
    !form.title.trim() && t('pHeadline'),
    !toBody(form.bodyText).length && t('pStory'),
    !form.author.trim() && t('pAuthor'),
  ].filter(Boolean) as string[];

  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) => setForm((f) => ({ ...f, [k]: v }));

  const save = (quiet = false) => {
    saveArticle({
      ...article,
      title: form.title.trim(),
      summary: form.summary.trim(),
      body: toBody(form.bodyText),
      categoryId: form.categoryId,
      author: form.author.trim(),
      coverUrl: form.coverUrl.trim() || null,
      relatedVideoIds: form.relatedVideoIds,
    });
    if (!quiet) toast(t('saved'));
  };

  const changeStatus = (status: Article['status'], message: string) => {
    if ((status === 'published' || status === 'review') && problems.length) {
      toast(problems[0], 'error');
      return;
    }
    if (dirty) save(true);
    setArticleStatus(article.id, status);
    toast(message);
  };

  const live = isBreakingLive(article);
  const videoOptions = db.videos.filter((v) => !form.relatedVideoIds.includes(v.id) && !v.hidden);

  return (
    <>
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <Link href="/articles" className="flex items-center gap-1 text-sm text-zinc-500 hover:text-ink">
          <ArrowLeft className="size-4" /> {t('nav_articles')}
        </Link>
        <ArticleStatusBadge status={article.status} />
        {live ? (
          <Badge tone="brand">
            <Zap className="size-3" /> {t('breaking')}
          </Badge>
        ) : null}
        {dirty ? <span className="text-xs font-medium text-amber-700">{t('unsaved')}</span> : null}
        <div className="ml-auto flex gap-2">
          {editable ? (
            <Button variant="secondary" disabled={!dirty} onClick={() => save()}>
              {t('save')}
            </Button>
          ) : null}
          {canPublish && article.status !== 'published' ? (
            <Button variant="primary" onClick={() => changeStatus('published', t('tPublished'))}>
              {t('publish')}
            </Button>
          ) : null}
          {!canPublish && editable && article.status === 'draft' ? (
            <Button variant="primary" onClick={() => changeStatus('review', t('tSentReview'))}>
              {t('submitReview')}
            </Button>
          ) : null}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
        <div className="flex flex-col gap-6">
          {!editable ? (
            <div className="rounded-lg bg-zinc-100 px-4 py-3 text-sm text-zinc-600">
              {t('readOnly')}
            </div>
          ) : null}
          <Card className="p-5">
            <div className="flex flex-col gap-4">
              <Field label={t('headline')}>
                <Input
                  className="kn h-11 text-base font-semibold"
                  value={form.title}
                  onChange={(e) => set('title', e.target.value)}
                  disabled={!editable}
                  placeholder="ಶೀರ್ಷಿಕೆ / Headline"
                />
              </Field>
              <Field label={t('summary')} hint={t('summaryHint')}>
                <Textarea
                  className="kn"
                  rows={2}
                  value={form.summary}
                  onChange={(e) => set('summary', e.target.value)}
                  disabled={!editable}
                />
              </Field>
              <Field label={t('story')} hint={t('storyHint')}>
                <Textarea
                  className="kn min-h-80"
                  rows={14}
                  value={form.bodyText}
                  onChange={(e) => set('bodyText', e.target.value)}
                  disabled={!editable}
                />
              </Field>
            </div>
          </Card>

          <Card>
            <CardHeader title={t('relatedVideos')} description={t('relatedVideosDesc')} />
            <div className="flex flex-col gap-3 p-5">
              {form.relatedVideoIds.map((vid) => {
                const v = db.videos.find((x) => x.id === vid);
                return (
                  <div key={vid} className="flex items-center gap-3">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img loading="lazy" src={ytThumb(v?.youtubeId ?? vid)} alt="" className="h-10 w-16 rounded object-cover" />
                    <span className="kn flex-1 truncate text-sm">{v?.title ?? vid}</span>
                    {editable ? (
                      <button
                        type="button"
                        aria-label={t('removeVideo')}
                        className="rounded p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700"
                        onClick={() => set('relatedVideoIds', form.relatedVideoIds.filter((x) => x !== vid))}
                      >
                        <X className="size-4" />
                      </button>
                    ) : null}
                  </div>
                );
              })}
              {editable ? (
                <Select
                  value=""
                  onChange={(e) => e.target.value && set('relatedVideoIds', [...form.relatedVideoIds, e.target.value])}
                >
                  <option value="">{t('addVideoOption')}</option>
                  {videoOptions.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.kind === 'short' ? t('shortPrefix') : ''}
                      {v.title.slice(0, 80)}
                    </option>
                  ))}
                </Select>
              ) : !form.relatedVideoIds.length ? (
                <p className="text-sm text-zinc-500">{t('none')}</p>
              ) : null}
            </div>
          </Card>
        </div>

        <div className="flex flex-col gap-6">
          <Card>
            <CardHeader title={t('details')} />
            <div className="flex flex-col gap-4 p-5">
              <Field label={t('colCategory')}>
                <Select
                  value={form.categoryId}
                  onChange={(e) => set('categoryId', e.target.value as CategoryId)}
                  disabled={!editable}
                >
                  {db.categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {catName(c)}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label={t('author')}>
                <Input value={form.author} onChange={(e) => set('author', e.target.value)} disabled={!editable} />
              </Field>
              <Field label={t('coverUrl')}>
                <Input
                  value={form.coverUrl}
                  onChange={(e) => set('coverUrl', e.target.value)}
                  disabled={!editable}
                  placeholder="https://…"
                />
              </Field>
              <div className="flex aspect-video items-center justify-center overflow-hidden rounded-lg bg-zinc-100">
                {form.coverUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img loading="lazy" src={form.coverUrl} alt={t('coverPreview')} className="h-full w-full object-cover" />
                ) : (
                  <ImageOff className="size-6 text-zinc-400" />
                )}
              </div>
              <p className="text-xs text-zinc-500">{t('uploadLater')}</p>
            </div>
          </Card>

          {can(role, 'articles.breaking') ? (
            <Card>
              <CardHeader
                title={t('breakingNews')}
                description={db.settings.autoPushBreaking ? t('breakingAutoDesc') : t('breakingDesc')}
              />
              <div className="flex flex-col gap-3 p-5">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-sm font-medium">{live ? t('breakingNow') : t('markBreaking')}</span>
                  <Toggle
                    label={t('breaking')}
                    checked={live}
                    onChange={(on) => {
                      setBreaking(article.id, on, hours);
                      toast(on ? t('tBreakingOn') : t('tBreakingOff'));
                    }}
                  />
                </div>
                {live ? (
                  <p className="text-xs text-zinc-500">{t('expiresWhen', { when: ago(article.breakingExpiresAt) })}</p>
                ) : (
                  <Field label={t('showFor')}>
                    <Select value={hours} onChange={(e) => setHours(Number(e.target.value))}>
                      {[1, 2, 3, 6, 12, 24].map((h) => (
                        <option key={h} value={h}>
                          {hoursLabel(h)}
                        </option>
                      ))}
                    </Select>
                  </Field>
                )}
                {article.status !== 'published' ? (
                  <p className="text-xs text-amber-700">{t('notPublishedYet')}</p>
                ) : null}
              </div>
            </Card>
          ) : null}

          <Card>
            <CardHeader title={t('colStatus')} />
            <div className="flex flex-col gap-2 p-5 text-sm">
              <Row label={t('colSource')} value={article.origin === 'website_sync' ? t('syncedFromWebsite') : t('srcHere')} />
              <Row label={t('created')} value={date(article.createdAt, true)} />
              <Row label={t('colUpdated')} value={date(article.updatedAt, true)} />
              <Row label={t('st_published')} value={date(article.publishedAt, true)} />
              {article.sourceUrl ? (
                <a
                  href={article.sourceUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-1 flex items-center gap-1 text-xs font-semibold text-accent"
                >
                  {t('openOnWebsite')} <ExternalLink className="size-3" />
                </a>
              ) : null}
              {article.origin === 'website_sync' ? (
                <p className="mt-1 text-xs text-zinc-500">{t('editsAppOnly')}</p>
              ) : null}

              <div className="mt-3 flex flex-wrap gap-2 border-t border-zinc-100 pt-3">
                {canPublish && article.status === 'published' ? (
                  <Button size="sm" onClick={() => changeStatus('draft', t('tUnpublished'))}>
                    {t('unpublish')}
                  </Button>
                ) : null}
                {canPublish && article.status === 'review' ? (
                  <Button size="sm" onClick={() => changeStatus('draft', t('tSentBack'))}>
                    {t('sendBack')}
                  </Button>
                ) : null}
                {!canPublish && editable && article.status === 'review' ? (
                  <Button size="sm" onClick={() => changeStatus('draft', t('tWithdrawn'))}>
                    {t('withdraw')}
                  </Button>
                ) : null}
                {canPublish && article.status !== 'archived' ? (
                  <Button size="sm" onClick={() => changeStatus('archived', t('tArchived'))}>
                    {t('archive')}
                  </Button>
                ) : null}
                {can(role, 'articles.delete') ? (
                  <Button
                    size="sm"
                    variant="danger"
                    icon={<Trash2 className="size-3.5" />}
                    onClick={() => {
                      if (window.confirm(t('deleteArticleConfirm'))) {
                        deleteArticle(article.id);
                        toast(t('tDeleted'));
                        router.replace('/articles');
                      }
                    }}
                  >
                    {t('delete')}
                  </Button>
                ) : null}
              </div>
            </div>
          </Card>
        </div>
      </div>
    </>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-3">
      <span className="text-zinc-500">{label}</span>
      <span className="text-right font-medium">{value}</span>
    </div>
  );
}
