'use client';

// Content helpers shared by several pages.
import { useT, type TFn } from '@/lib/i18n';
import type { ArticleStatus, ContentRef, Db, PushStatus, ReportStatus } from '@/lib/types';

import { Badge } from './ui';

export function ArticleStatusBadge({ status }: { status: ArticleStatus }) {
  const t = useT();
  const tone = status === 'review' ? 'amber' : status === 'published' ? 'green' : 'gray';
  return <Badge tone={tone}>{t(`st_${status}`)}</Badge>;
}

export function PushStatusBadge({ status }: { status: PushStatus }) {
  const t = useT();
  const tone = status === 'scheduled' ? 'blue' : status === 'sent' ? 'green' : 'gray';
  return <Badge tone={tone}>{status === 'draft' ? t('st_draft') : t(`ps_${status}`)}</Badge>;
}

export function ReportStatusBadge({ status }: { status: ReportStatus }) {
  const t = useT();
  const tone = status === 'open' ? 'red' : status === 'resolved' ? 'green' : 'gray';
  return <Badge tone={tone}>{t(`rs_${status}`)}</Badge>;
}

export function isBreakingLive(a: { isBreaking: boolean; breakingExpiresAt: string | null }) {
  return a.isBreaking && !!a.breakingExpiresAt && Date.parse(a.breakingExpiresAt) > Date.now();
}

export function refTitle(db: Db, ref: ContentRef | null, t: TFn) {
  if (!ref) return t('appHome');
  if (ref.type === 'article') return db.articles.find((a) => a.id === ref.id)?.title ?? t('deletedArticle');
  return db.videos.find((v) => v.id === ref.id)?.title ?? t('deletedVideo');
}

export function refHref(ref: ContentRef | null) {
  if (!ref) return null;
  return ref.type === 'article' ? `/articles/${ref.id}` : '/videos';
}
