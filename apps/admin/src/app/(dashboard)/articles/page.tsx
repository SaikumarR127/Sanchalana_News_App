'use client';

import { ImageOff, Newspaper, Plus, Search, Zap } from 'lucide-react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useMemo, useState } from 'react';

import { ArticleStatusBadge, isBreakingLive } from '@/components/content';
import { Badge, Button, Card, cx, EmptyState, Input, PageHeader, Select, Td, Th } from '@/components/ui';
import { useT, type TKey } from '@/lib/i18n';
import { can } from '@/lib/permissions';
import { useStore } from '@/lib/store';
import type { ArticleStatus, CategoryId } from '@/lib/types';
import { useFormat } from '@/lib/use-format';

const TABS: { key: ArticleStatus | 'all'; label: TKey }[] = [
  { key: 'all', label: 'all' },
  { key: 'review', label: 'st_review' },
  { key: 'draft', label: 'tabDrafts' },
  { key: 'published', label: 'st_published' },
  { key: 'archived', label: 'st_archived' },
];

export default function ArticlesPage() {
  const { db, user, createArticle } = useStore();
  const t = useT();
  const { ago, catName } = useFormat();
  const router = useRouter();
  const params = useSearchParams();
  const status = (params.get('status') as ArticleStatus | null) ?? 'all';
  const [category, setCategory] = useState<CategoryId | 'all'>('all');
  const [query, setQuery] = useState('');

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return db.articles
      .filter((a) => status === 'all' || a.status === status)
      .filter((a) => category === 'all' || a.categoryId === category)
      .filter((a) => !q || a.title.toLowerCase().includes(q) || a.author.toLowerCase().includes(q))
      .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
  }, [db.articles, status, category, query]);

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: db.articles.length };
    for (const a of db.articles) c[a.status] = (c[a.status] ?? 0) + 1;
    return c;
  }, [db.articles]);


  return (
    <>
      <PageHeader
        title={t('nav_articles')}
        description={t('articlesDesc')}
        actions={
          can(user?.role, 'articles.create') ? (
            <Button
              variant="primary"
              icon={<Plus className="size-4" />}
              onClick={() => router.push(`/articles/${createArticle()}`)}
            >
              {t('newArticle')}
            </Button>
          ) : null
        }
      />

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="flex rounded-lg border border-zinc-200 bg-white p-0.5">
          {TABS.map((tab) => (
            <Link
              key={tab.key}
              href={tab.key === 'all' ? '/articles' : `/articles?status=${tab.key}`}
              className={cx(
                'rounded-md px-3 py-1.5 text-xs font-semibold',
                status === tab.key ? 'bg-ink text-white' : 'text-zinc-600 hover:bg-zinc-100',
              )}
            >
              {t(tab.label)} <span className="opacity-60">{counts[tab.key] ?? 0}</span>
            </Link>
          ))}
        </div>
        <Select value={category} onChange={(e) => setCategory(e.target.value as CategoryId | 'all')} className="w-40">
          <option value="all">{t('allCategories')}</option>
          {db.categories.map((c) => (
            <option key={c.id} value={c.id}>
              {catName(c)}
            </option>
          ))}
        </Select>
        <div className="relative ml-auto w-full sm:w-64">
          <Search className="pointer-events-none absolute top-2.5 left-2.5 size-4 text-zinc-400" />
          <Input placeholder={t('searchArticles')} value={query} onChange={(e) => setQuery(e.target.value)} className="pl-8" />
        </div>
      </div>

      <Card className="overflow-hidden">
        {rows.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px]">
              <thead className="border-b border-zinc-100 bg-zinc-50/60">
                <tr>
                  <Th className="w-20" />
                  <Th>{t('colTitle')}</Th>
                  <Th>{t('colCategory')}</Th>
                  <Th>{t('colStatus')}</Th>
                  <Th>{t('colSource')}</Th>
                  <Th>{t('colUpdated')}</Th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {rows.map((a) => (
                  <tr key={a.id} className="cursor-pointer hover:bg-zinc-50" onClick={() => router.push(`/articles/${a.id}`)}>
                    <Td>
                      <div className="flex h-11 w-16 items-center justify-center overflow-hidden rounded-md bg-zinc-100">
                        {a.coverUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img loading="lazy" src={a.coverUrl} alt="" className="h-full w-full object-cover" />
                        ) : (
                          <ImageOff className="size-4 text-zinc-400" />
                        )}
                      </div>
                    </Td>
                    <Td>
                      <Link
                        href={`/articles/${a.id}`}
                        className="kn line-clamp-2 font-medium text-ink hover:underline"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {a.title || <span className="text-zinc-400 italic">{t('untitled')}</span>}
                      </Link>
                      <div className="mt-0.5 flex items-center gap-1.5 text-xs text-zinc-500">
                        {a.author}
                        {isBreakingLive(a) ? (
                          <Badge tone="brand">
                            <Zap className="size-3" /> {t('breaking')}
                          </Badge>
                        ) : null}
                      </div>
                    </Td>
                    <Td className="text-zinc-600">{catName(db.categories.find((c) => c.id === a.categoryId))}</Td>
                    <Td>
                      <ArticleStatusBadge status={a.status} />
                    </Td>
                    <Td className="text-xs text-zinc-500">{a.origin === 'website_sync' ? t('srcWebsite') : t('srcHere')}</Td>
                    <Td className="text-xs whitespace-nowrap text-zinc-500">{ago(a.updatedAt)}</Td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState icon={<Newspaper className="size-8" />} title={t('noArticles')}>
            {t('noArticlesHint')}
          </EmptyState>
        )}
      </Card>
    </>
  );
}
