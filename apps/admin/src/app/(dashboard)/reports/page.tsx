'use client';

import { Flag } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';

import { refHref, refTitle, ReportStatusBadge } from '@/components/content';
import { RequirePermission } from '@/components/RequirePermission';
import { useToast } from '@/components/toast';
import { Button, Card, cx, EmptyState, Field, Modal, PageHeader, Textarea } from '@/components/ui';
import { useT } from '@/lib/i18n';
import { useStore } from '@/lib/store';
import type { ContentReport, ReportStatus } from '@/lib/types';
import { useFormat } from '@/lib/use-format';

export default function ReportsPage() {
  const { db } = useStore();
  const t = useT();
  const { ago } = useFormat();
  const [filter, setFilter] = useState<ReportStatus>('open');
  const [handling, setHandling] = useState<{ report: ContentReport; status: 'resolved' | 'dismissed' } | null>(null);
  const rows = db.reports.filter((r) => r.status === filter).sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));

  return (
    <RequirePermission permission="reports.manage">
      <PageHeader
        title={t('reportsTitle')}
        description={t('reportsDesc')}
      />

      <div className="mb-4 flex rounded-lg border border-zinc-200 bg-white p-0.5 sm:w-fit">
        {(['open', 'resolved', 'dismissed'] as const).map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => setFilter(s)}
            className={cx(
              'flex-1 rounded-md px-3 py-1.5 text-xs font-semibold',
              filter === s ? 'bg-ink text-white' : 'text-zinc-600 hover:bg-zinc-100',
            )}
          >
            {t(`rs_${s}`)} <span className="opacity-60">{db.reports.filter((r) => r.status === s).length}</span>
          </button>
        ))}
      </div>

      <Card>
        {rows.length ? (
          <ul className="divide-y divide-zinc-100">
            {rows.map((r) => {
              const href = refHref(r.target);
              return (
                <li key={r.id} className="flex flex-col gap-2 px-5 py-4 md:flex-row md:items-start">
                  <div className="flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <ReportStatusBadge status={r.status} />
                      <span className="text-sm font-semibold">{r.reason}</span>
                      <span className="text-xs text-zinc-500">{ago(r.createdAt)}</span>
                    </div>
                    {href ? (
                      <Link href={href} className="kn mt-1 block text-sm text-accent hover:underline">
                        {refTitle(db, r.target, t)}
                      </Link>
                    ) : null}
                    {r.details ? <p className="mt-1 text-sm text-zinc-600">“{r.details}”</p> : null}
                    {r.status !== 'open' ? (
                      <p className="mt-2 text-xs text-zinc-500">
                        {r.handledBy}: {r.resolutionNote || t('noNote')}
                      </p>
                    ) : null}
                  </div>
                  {r.status === 'open' ? (
                    <div className="flex gap-2">
                      <Button size="sm" variant="primary" onClick={() => setHandling({ report: r, status: 'resolved' })}>
                        {t('resolve')}
                      </Button>
                      <Button size="sm" onClick={() => setHandling({ report: r, status: 'dismissed' })}>
                        {t('dismiss')}
                      </Button>
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        ) : (
          <EmptyState icon={<Flag className="size-8" />} title={t('noReports')} />
        )}
      </Card>

      {handling ? <HandleModal {...handling} onClose={() => setHandling(null)} /> : null}
    </RequirePermission>
  );
}

function HandleModal({ report, status, onClose }: { report: ContentReport; status: 'resolved' | 'dismissed'; onClose: () => void }) {
  const { updateReport } = useStore();
  const toast = useToast();
  const t = useT();
  const [note, setNote] = useState('');
  return (
    <Modal
      open
      title={status === 'resolved' ? t('resolveReport') : t('dismissReport')}
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose}>{t('cancel')}</Button>
          <Button
            variant="primary"
            disabled={!note.trim()}
            onClick={() => {
              updateReport(report.id, { status, resolutionNote: note.trim() });
              toast(status === 'resolved' ? t('tResolved') : t('tDismissed'));
              onClose();
            }}
          >
            {status === 'resolved' ? t('resolve') : t('dismiss')}
          </Button>
        </>
      }
    >
      <Field
        label={t('note')}
        hint={status === 'resolved' ? t('noteResolveHint') : t('noteDismissHint')}
      >
        <Textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} autoFocus />
      </Field>
    </Modal>
  );
}
