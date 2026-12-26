'use client';

import { AlertTriangle, ArrowRight, Clapperboard, Flag, Newspaper, Radio, Send, Zap } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';

import { ArticleStatusBadge, isBreakingLive } from '@/components/content';
import { Badge, Card, CardHeader, PageHeader } from '@/components/ui';
import { useT } from '@/lib/i18n';
import { can } from '@/lib/permissions';
import { useStore } from '@/lib/store';
import { useFormat } from '@/lib/use-format';

function Stat({ label, value, icon, href }: { label: string; value: number; icon: ReactNode; href: string }) {
  return (
    <Link href={href} className="group rounded-xl border border-zinc-200 bg-white p-4 transition hover:border-zinc-300">
      <div className="flex items-center justify-between gap-2 text-zinc-500">
        <span className="text-xs font-medium">{label}</span>
        {icon}
      </div>
      <div className="mt-2 text-2xl font-bold tabular-nums">{value}</div>
    </Link>
  );
}

export default function OverviewPage() {
  const { db, user } = useStore();
  const t = useT();
  const { ago } = useFormat();
  const published = db.articles.filter((a) => a.status === 'published');
  const review = db.articles.filter((a) => a.status === 'review');
  const drafts = db.articles.filter((a) => a.status === 'draft');
  const breaking = db.articles.filter((a) => a.status === 'published' && isBreakingLive(a));
  const openReports = db.reports.filter((r) => r.status === 'open');
  const scheduled = db.notifications.filter((n) => n.status === 'scheduled');
  const videos = db.videos.filter((v) => !v.hidden);
  const seesReports = can(user?.role, 'reports.manage');

  return (
    <>
      <PageHeader title={t('hello', { name: user?.name ?? '' })} description={t('overviewDesc')} />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label={t('statPublished')} value={published.length} icon={<Newspaper className="size-4 shrink-0" />} href="/articles" />
        <Stat label={t('statReview')} value={review.length} icon={<AlertTriangle className="size-4 shrink-0" />} href="/articles?status=review" />
        <Stat label={t('statVideos')} value={videos.length} icon={<Clapperboard className="size-4 shrink-0" />} href="/videos" />
        <Stat label={t('statReports')} value={openReports.length} icon={<Flag className="size-4 shrink-0" />} href={seesReports ? '/reports' : '/'} />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader
            title={t('needsAttention')}
            description={t('needsAttentionDesc')}
            actions={
              <Link href="/articles?status=review" className="text-xs font-semibold whitespace-nowrap text-accent">
                {t('allArticles')}
              </Link>
            }
          />
          <ul className="divide-y divide-zinc-100">
            {review.map((a) => (
              <li key={a.id}>
                <Link href={`/articles/${a.id}`} className="flex items-center gap-3 px-5 py-3 hover:bg-zinc-50">
                  <ArticleStatusBadge status={a.status} />
                  <span className="kn flex-1 truncate text-sm font-medium">{a.title || t('untitled')}</span>
                  <span className="text-xs text-zinc-500">{a.author}</span>
                  <ArrowRight className="size-4 text-zinc-400" />
                </Link>
              </li>
            ))}
            {seesReports &&
              openReports.map((r) => {
                const a = db.articles.find((x) => x.id === r.target.id);
                return (
                  <li key={r.id}>
                    <Link href="/reports" className="flex items-center gap-3 px-5 py-3 hover:bg-zinc-50">
                      <Badge tone="red">{t('report')}</Badge>
                      <span className="kn flex-1 truncate text-sm">
                        <span className="font-medium">{r.reason}:</span> {a?.title ?? r.target.id}
                      </span>
                      <span className="text-xs whitespace-nowrap text-zinc-500">{ago(r.createdAt)}</span>
                      <ArrowRight className="size-4 text-zinc-400" />
                    </Link>
                  </li>
                );
              })}
            {!review.length && !(seesReports && openReports.length) ? (
              <li className="px-5 py-8 text-center text-sm text-zinc-500">{t('nothingWaiting')}</li>
            ) : null}
          </ul>
          {drafts.length ? (
            <div className="border-t border-zinc-100 px-5 py-3 text-xs text-zinc-500">{t('draftsNotSubmitted', { n: drafts.length })}</div>
          ) : null}
        </Card>

        <div className="flex flex-col gap-6">
          <Card>
            <CardHeader title={t('breakingNow')} description={t('breakingNowDesc')} />
            <div className="px-5 py-4">
              {breaking.length ? (
                breaking.map((a) => (
                  <Link key={a.id} href={`/articles/${a.id}`} className="mb-3 block last:mb-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone="brand">
                        <Zap className="size-3" /> {t('breaking')}
                      </Badge>
                      <span className="text-xs text-zinc-500">{t('expires', { when: ago(a.breakingExpiresAt) })}</span>
                    </div>
                    <p className="kn mt-1.5 text-sm font-semibold">{a.title}</p>
                  </Link>
                ))
              ) : (
                <p className="text-sm text-zinc-500">{t('noBreaking')}</p>
              )}
            </div>
          </Card>

          <Card>
            <CardHeader title={t('contentSync')} />
            <ul className="divide-y divide-zinc-100 text-sm">
              <li className="flex items-center gap-3 px-5 py-3">
                <Radio className="size-4 shrink-0 text-zinc-400" />
                <span className="flex-1">{t('websiteArticles')}</span>
                <Badge>{t('notConnected')}</Badge>
              </li>
              <li className="flex items-center gap-3 px-5 py-3">
                <Radio className="size-4 shrink-0 text-zinc-400" />
                <span className="flex-1">{t('youtubeChannel')}</span>
                <Badge>{t('notConnected')}</Badge>
              </li>
              <li className="flex items-center gap-3 px-5 py-3">
                <Send className="size-4 shrink-0 text-zinc-400" />
                <span className="flex-1">{t('scheduledAlerts')}</span>
                <span className="text-xs font-semibold tabular-nums">{scheduled.length}</span>
              </li>
            </ul>
            <p className="border-t border-zinc-100 px-5 py-3 text-xs text-zinc-500">{t('syncNote')}</p>
          </Card>
        </div>
      </div>
    </>
  );
}
