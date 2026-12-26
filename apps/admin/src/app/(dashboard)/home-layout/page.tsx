'use client';

import { ArrowDown, ArrowUp } from 'lucide-react';
import { useState } from 'react';

import { RequirePermission } from '@/components/RequirePermission';
import { useToast } from '@/components/toast';
import { Button, Card, CardHeader, cx, Input, PageHeader, Toggle } from '@/components/ui';
import { useT } from '@/lib/i18n';
import { useStore } from '@/lib/store';
import type { Category, HomeSection, HomeSectionKey } from '@/lib/types';


function move<T>(list: T[], i: number, dir: -1 | 1) {
  const j = i + dir;
  if (j < 0 || j >= list.length) return list;
  const next = [...list];
  [next[i], next[j]] = [next[j], next[i]];
  return next;
}

export default function HomeLayoutPage() {
  const t = useT();
  return (
    <RequirePermission permission="layout.manage">
      <PageHeader title={t('nav_home')} description={t('homeDesc')} />
      <div className="flex flex-col gap-6">
        <SectionsEditor />
        <CategoriesEditor />
      </div>
    </RequirePermission>
  );
}

function SectionsEditor() {
  const { db, setHomeSections } = useStore();
  const toast = useToast();
  const t = useT();
  const label = (k: HomeSectionKey) => t(`sec_${k}`);
  const [sections, setSections] = useState<HomeSection[]>(db.homeSections);
  const dirty = JSON.stringify(sections) !== JSON.stringify(db.homeSections);

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_260px]">
      <Card>
        <CardHeader
          title={t('homeSections')}
          description={t('homeSectionsDesc')}
          actions={
            <Button
              variant="primary"
              size="sm"
              disabled={!dirty}
              onClick={() => {
                setHomeSections(sections);
                toast(t('tHomeSaved'));
              }}
            >
              {t('save')}
            </Button>
          }
        />
        <ul className="divide-y divide-zinc-100">
          {sections.map((s, i) => (
            <li key={s.key} className={cx('flex items-center gap-3 px-5 py-3', !s.enabled && 'opacity-60')}>
              <div className="flex flex-col">
                <button
                  type="button"
                  aria-label={t('moveUp')}
                  disabled={i === 0}
                  onClick={() => setSections(move(sections, i, -1))}
                  className="rounded p-0.5 text-zinc-500 hover:bg-zinc-100 disabled:opacity-30"
                >
                  <ArrowUp className="size-3.5" />
                </button>
                <button
                  type="button"
                  aria-label={t('moveDown')}
                  disabled={i === sections.length - 1}
                  onClick={() => setSections(move(sections, i, 1))}
                  className="rounded p-0.5 text-zinc-500 hover:bg-zinc-100 disabled:opacity-30"
                >
                  <ArrowDown className="size-3.5" />
                </button>
              </div>
              <div className="flex-1">
                <div className="text-sm font-semibold">{label(s.key)}</div>
                <div className="text-xs text-zinc-500">{t(`secHelp_${s.key}`)}</div>
              </div>
              <Toggle
                label={t('showX', { name: label(s.key) })}
                checked={s.enabled}
                onChange={(on) => setSections(sections.map((x) => (x.key === s.key ? { ...x, enabled: on } : x)))}
              />
            </li>
          ))}
        </ul>
      </Card>

      <div>
        <p className="mb-2 text-xs font-semibold text-zinc-500">{t('preview')}</p>
        <div className="mx-auto w-56 rounded-[28px] border-[6px] border-zinc-800 bg-[#0f1115] p-2.5 shadow-lg">
          <div className="mb-2 flex items-center gap-1.5 px-1">
            <span className="size-4 rounded bg-brand" />
            <span className="h-2 w-20 rounded bg-zinc-600" />
          </div>
          <div className="flex flex-col gap-2">
            {sections
              .filter((s) => s.enabled)
              .map((s) => (
                <div key={s.key} className="rounded-md bg-[#1f232c] p-2">
                  <div className={cx('mb-1.5 text-[9px] font-bold tracking-wide uppercase', s.key === 'breaking' ? 'text-brand' : 'text-zinc-400')}>
                    {label(s.key)}
                  </div>
                  {s.key === 'breaking' ? <div className="h-14 rounded bg-zinc-700" /> : null}
                  {s.key === 'latest_videos' || s.key === 'shorts' || s.key === 'viewer_videos' ? (
                    <div className="flex gap-1">
                      {[0, 1, 2].map((k) => (
                        <div key={k} className={cx('flex-1 rounded bg-zinc-700', s.key === 'shorts' ? 'h-12' : 'h-7')} />
                      ))}
                    </div>
                  ) : null}
                  {s.key === 'categories' ? (
                    <div className="flex gap-1">
                      {[0, 1, 2, 3].map((k) => (
                        <div key={k} className={cx('h-3 flex-1 rounded-full', k === 0 ? 'bg-[#7c9cff]' : 'bg-zinc-700')} />
                      ))}
                    </div>
                  ) : null}
                  {s.key === 'articles' ? (
                    <div className="flex flex-col gap-1">
                      {[0, 1].map((k) => (
                        <div key={k} className="flex gap-1">
                          <div className="h-5 w-8 rounded bg-zinc-700" />
                          <div className="h-2 flex-1 rounded bg-zinc-600" />
                        </div>
                      ))}
                    </div>
                  ) : null}
                </div>
              ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function CategoriesEditor() {
  const { db, setCategories } = useStore();
  const toast = useToast();
  const t = useT();
  const [cats, setCats] = useState<Category[]>([...db.categories].sort((a, b) => a.order - b.order));
  const dirty = JSON.stringify(cats.map((c, i) => ({ ...c, order: i }))) !== JSON.stringify([...db.categories].sort((a, b) => a.order - b.order));
  const update = (id: string, patch: Partial<Category>) => setCats(cats.map((c) => (c.id === id ? { ...c, ...patch } : c)));

  return (
    <Card>
      <CardHeader
        title={t('sec_categories')}
        description={t('categoriesDesc')}
        actions={
          <Button
            variant="primary"
            size="sm"
            disabled={!dirty || cats.some((c) => !c.nameEn.trim() || !c.nameKn.trim())}
            onClick={() => {
              setCategories(cats.map((c, i) => ({ ...c, nameEn: c.nameEn.trim(), nameKn: c.nameKn.trim(), order: i })));
              toast(t('tCatsSaved'));
            }}
          >
            {t('save')}
          </Button>
        }
      />
      <ul className="divide-y divide-zinc-100">
        {cats.map((c, i) => (
          <li key={c.id} className="flex flex-wrap items-center gap-3 px-5 py-2.5">
            <div className="flex">
              <button
                type="button"
                aria-label={t('moveUp')}
                disabled={i === 0}
                onClick={() => setCats(move(cats, i, -1))}
                className="rounded p-1 text-zinc-500 hover:bg-zinc-100 disabled:opacity-30"
              >
                <ArrowUp className="size-3.5" />
              </button>
              <button
                type="button"
                aria-label={t('moveDown')}
                disabled={i === cats.length - 1}
                onClick={() => setCats(move(cats, i, 1))}
                className="rounded p-1 text-zinc-500 hover:bg-zinc-100 disabled:opacity-30"
              >
                <ArrowDown className="size-3.5" />
              </button>
            </div>
            <Input aria-label={t('englishName')} className="w-36" value={c.nameEn} onChange={(e) => update(c.id, { nameEn: e.target.value })} />
            <Input aria-label={t('kannadaName')} className="kn w-36" value={c.nameKn} onChange={(e) => update(c.id, { nameKn: e.target.value })} />
            <span className="flex-1 text-xs text-zinc-500">
              {t('nPublished', { n: db.articles.filter((a) => a.categoryId === c.id && a.status === 'published').length })}
            </span>
            <Toggle label={t('showX', { name: c.nameEn })} checked={c.visible} onChange={(on) => update(c.id, { visible: on })} />
          </li>
        ))}
      </ul>
    </Card>
  );
}
