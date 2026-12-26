'use client';

import { Bell, CalendarClock, Send, Zap } from 'lucide-react';
import Link from 'next/link';
import { useMemo, useState } from 'react';

import { PushStatusBadge, refHref, refTitle } from '@/components/content';
import { RequirePermission } from '@/components/RequirePermission';
import { useToast } from '@/components/toast';
import { Badge, Button, Card, CardHeader, cx, EmptyState, Field, Input, PageHeader, Select, Td, Textarea, Th } from '@/components/ui';
import { toLocalInput } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { useStore, type PushInput } from '@/lib/store';
import type { ContentRef } from '@/lib/types';
import { useFormat } from '@/lib/use-format';

const TITLE_MAX = 50;
const BODY_MAX = 150;

export default function NotificationsPage() {
  const t = useT();
  return (
    <RequirePermission permission="notifications.send">
      <PageHeader title={t('nav_notifications')} description={t('notifDesc')} />
      <div className="grid gap-6 xl:grid-cols-[1fr_300px]">
        <Composer />
        <AutoCard />
      </div>
      <History />
    </RequirePermission>
  );
}

function encodeRef(r: ContentRef | null) {
  return r ? `${r.type}:${r.id}` : '';
}
function decodeRef(s: string): ContentRef | null {
  if (!s) return null;
  const [type, ...rest] = s.split(':');
  return { type: type as ContentRef['type'], id: rest.join(':') };
}

function Composer() {
  const { db, createPush } = useStore();
  const toast = useToast();
  const t = useT();
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [target, setTarget] = useState('');
  const [mode, setMode] = useState<PushInput['mode']>('now');
  const [when, setWhen] = useState(() => toLocalInput(new Date(Date.now() + 60 * 60_000)));

  const published = db.articles.filter((a) => a.status === 'published');
  const videos = db.videos.filter((v) => !v.hidden);

  const pickTarget = (value: string) => {
    setTarget(value);
    const ref = decodeRef(value);
    if (ref && !body) setBody(refTitle(db, ref, t).slice(0, BODY_MAX));
  };

  const error = !title.trim() ? t('errTitle') : !body.trim() ? t('errMessage') : null;

  const submit = () => {
    if (error) return toast(error, 'error');
    if (mode === 'schedule' && new Date(when).getTime() <= new Date().getTime()) {
      return toast(t('errFuture'), 'error');
    }
    if (mode === 'now' && !window.confirm(t('confirmSend'))) return;
    createPush({
      title: title.trim(),
      body: body.trim(),
      target: decodeRef(target),
      mode,
      scheduledAt: mode === 'schedule' ? new Date(when).toISOString() : null,
    });
    toast(mode === 'now' ? t('tSentDemo') : mode === 'schedule' ? t('ps_scheduled') : t('tDraftSaved'));
    setTitle('');
    setBody('');
    setTarget('');
  };

  return (
    <Card>
      <CardHeader title={t('newAlert')} />
      <div className="grid gap-5 p-5 lg:grid-cols-[1fr_220px]">
        <div className="flex flex-col gap-4">
          <Field label={t('alertTitle', { n: title.length, max: TITLE_MAX })}>
            <Input className="kn" maxLength={TITLE_MAX} value={title} onChange={(e) => setTitle(e.target.value)} placeholder={t('breaking')} />
          </Field>
          <Field label={t('alertMessage', { n: body.length, max: BODY_MAX })}>
            <Textarea className="kn" rows={3} maxLength={BODY_MAX} value={body} onChange={(e) => setBody(e.target.value)} />
          </Field>
          <Field label={t('opens')} hint={t('opensHint')}>
            <Select value={target} onChange={(e) => pickTarget(e.target.value)}>
              <option value="">{t('appHome')}</option>
              <optgroup label={t('nav_articles')}>
                {published.map((a) => (
                  <option key={a.id} value={encodeRef({ type: 'article', id: a.id })}>
                    {a.title.slice(0, 70)}
                  </option>
                ))}
              </optgroup>
              <optgroup label={t('nav_videos')}>
                {videos.map((v) => (
                  <option key={v.id} value={encodeRef({ type: v.kind, id: v.id })}>
                    {v.kind === 'short' ? t('shortPrefix') : ''}
                    {v.title.slice(0, 70)}
                  </option>
                ))}
              </optgroup>
            </Select>
          </Field>
          <div className="flex flex-wrap gap-2">
            {(
              [
                ['now', t('sendNow'), <Send key="s" className="size-3.5" />],
                ['schedule', t('schedule'), <CalendarClock key="c" className="size-3.5" />],
                ['draft', t('saveDraft'), null],
              ] as const
            ).map(([m, label, icon]) => (
              <button
                key={m}
                type="button"
                onClick={() => setMode(m)}
                className={cx(
                  'flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold',
                  mode === m ? 'border-accent bg-blue-50 text-accent' : 'border-zinc-200 text-zinc-600 hover:bg-zinc-50',
                )}
              >
                {icon}
                {label}
              </button>
            ))}
          </div>
          {mode === 'schedule' ? (
            <Field label={t('sendAt')}>
              <Input type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} className="w-60" />
            </Field>
          ) : null}
          <div>
            <Button variant="primary" onClick={submit} disabled={!!error}>
              {mode === 'now' ? t('sendAlert') : mode === 'schedule' ? t('scheduleAlert') : t('saveDraft')}
            </Button>
          </div>
        </div>

        <div>
          <p className="mb-2 text-xs font-semibold text-zinc-500">{t('preview')}</p>
          <div className="rounded-2xl bg-zinc-800 p-3">
            <div className="rounded-xl bg-white/95 p-3 shadow">
              <div className="flex items-center gap-1.5 text-[10px] text-zinc-500">
                <span className="size-3.5 rounded bg-brand" /> {t('appName')} · {t('now')}
              </div>
              <div className="kn mt-1 text-sm font-semibold">{title || t('colTitle')}</div>
              <div className="kn line-clamp-3 text-xs text-zinc-600">{body || t('message')}</div>
            </div>
          </div>
        </div>
      </div>
    </Card>
  );
}

function AutoCard() {
  const { db } = useStore();
  const t = useT();
  return (
    <Card className="h-fit">
      <CardHeader title={t('autoAlerts')} />
      <div className="flex flex-col gap-3 p-5 text-sm">
        <div className="flex items-center gap-2">
          <Zap className="size-4 text-brand" />
          <span className="flex-1">{t('breakingStories')}</span>
          {db.settings.autoPushBreaking ? <Badge tone="green">{t('on')}</Badge> : <Badge>{t('off')}</Badge>}
        </div>
        <p className="text-xs text-zinc-500">{t('autoDesc')}</p>
        <Link href="/settings" className="text-xs font-semibold text-accent">
          {t('changeInSettings')}
        </Link>
      </div>
    </Card>
  );
}

function History() {
  const { db, cancelPush } = useStore();
  const toast = useToast();
  const t = useT();
  const { ago, date } = useFormat();
  const rows = useMemo(
    () =>
      [...db.notifications].sort(
        (a, b) => Date.parse(b.sentAt ?? b.scheduledAt ?? b.createdAt) - Date.parse(a.sentAt ?? a.scheduledAt ?? a.createdAt),
      ),
    [db.notifications],
  );

  return (
    <Card className="mt-6 overflow-hidden">
      <CardHeader title={t('history')} description={t('historyDesc')} />
      {rows.length ? (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px]">
            <thead className="border-b border-zinc-100 bg-zinc-50/60">
              <tr>
                <Th>{t('colAlert')}</Th>
                <Th>{t('opens')}</Th>
                <Th>{t('colStatus')}</Th>
                <Th>{t('colWhen')}</Th>
                <Th>{t('colBy')}</Th>
                <Th />
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {rows.map((n) => {
                const href = refHref(n.target);
                return (
                  <tr key={n.id}>
                    <Td>
                      <div className="kn font-medium">{n.title}</div>
                      <div className="kn line-clamp-1 text-xs text-zinc-500">{n.body}</div>
                    </Td>
                    <Td className="max-w-56">
                      {href ? (
                        <Link href={href} className="kn line-clamp-1 text-xs text-accent hover:underline">
                          {refTitle(db, n.target, t)}
                        </Link>
                      ) : (
                        <span className="text-xs text-zinc-500">{t('appHome')}</span>
                      )}
                    </Td>
                    <Td>
                      <div className="flex items-center gap-1">
                        <PushStatusBadge status={n.status} />
                        {n.auto ? <Badge tone="brand">{t('auto')}</Badge> : null}
                      </div>
                    </Td>
                    <Td className="text-xs whitespace-nowrap text-zinc-600">
                      {n.status === 'sent'
                        ? ago(n.sentAt)
                        : n.status === 'scheduled'
                          ? date(n.scheduledAt, true)
                          : ago(n.createdAt)}
                    </Td>
                    <Td className="text-xs text-zinc-600">{n.createdBy}</Td>
                    <Td className="text-right">
                      {n.status === 'scheduled' ? (
                        <Button
                          size="sm"
                          onClick={() => {
                            cancelPush(n.id);
                            toast(t('tCancelled'));
                          }}
                        >
                          {t('cancel')}
                        </Button>
                      ) : null}
                    </Td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <EmptyState icon={<Bell className="size-8" />} title={t('noAlerts')} />
      )}
    </Card>
  );
}
