'use client';

import { IdCard } from 'lucide-react';
import { useState } from 'react';

import { RequirePermission } from '@/components/RequirePermission';
import { useToast } from '@/components/toast';
import { Button, Card, cx, EmptyState, PageHeader } from '@/components/ui';
import { useT } from '@/lib/i18n';
import { useStore } from '@/lib/store';
import type { KycRequest } from '@/lib/types';
import { useFormat } from '@/lib/use-format';

const PAN_CHECK = 'https://eportal.incometax.gov.in/iec/foservices/#/pre-login/verifyYourPAN';

/** Readers who want to send videos. An admin checks each one and allows them to upload. */
export default function ViewerKycPage() {
  const { db, reviewKyc } = useStore();
  const toast = useToast();
  const t = useT();
  const { ago } = useFormat();
  const [filter, setFilter] = useState<KycRequest['status']>('pending');
  const rows = db.kycRequests.filter((k) => k.status === filter);
  // Readers were promised an answer within 24 hours, so whoever has waited longest comes first.
  if (filter === 'pending') rows.sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));

  const decide = (k: KycRequest, approve: boolean) => {
    if (!window.confirm(t(approve ? 'kycConfirmApprove' : 'kycConfirmReject', { name: k.name }))) return;
    // Not said before the database agrees: it refuses when the viewer changed their name meanwhile.
    reviewKyc(k, approve, () => toast(t(approve ? 'tKycApproved' : 'tKycRejected')));
  };

  return (
    <RequirePermission permission="kyc.review">
      <PageHeader title={t('nav_viewerKyc')} description={t('kycDesc')} />

      <Card className="mb-4 px-5 py-4 text-sm text-zinc-600">
        <p>
          <b>PAN:</b> {t('kycHowPan')}{' '}
          <a href={PAN_CHECK} target="_blank" rel="noreferrer" className="text-accent hover:underline">
            {t('kycPanLink')}
          </a>
        </p>
      </Card>

      <div className="mb-4 flex rounded-lg border border-zinc-200 bg-white p-0.5 sm:w-fit">
        {(['pending', 'approved', 'rejected'] as const).map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => setFilter(s)}
            className={cx(
              'flex-1 rounded-md px-3 py-1.5 text-xs font-semibold whitespace-nowrap',
              filter === s ? 'bg-ink text-white' : 'text-zinc-600 hover:bg-zinc-100',
            )}
          >
            {t(`kyc_${s}`)} <span className="opacity-60">{db.kycRequests.filter((k) => k.status === s).length}</span>
          </button>
        ))}
      </div>

      <Card>
        {rows.length ? (
          <ul className="divide-y divide-zinc-100">
            {rows.map((k) => (
              <li key={k.userId} className="flex flex-col gap-3 px-5 py-4 md:flex-row md:items-center">
                <div className="min-w-0 flex-1">
                  <div className="kn text-sm font-semibold break-words">{k.name}</div>
                  <div className="mt-1 text-sm">
                    {k.idType === 'pan' ? (
                      <>
                        PAN <span className="font-mono font-semibold">{k.idNumber}</span>
                      </>
                    ) : (
                      t('vvAadhaar', { last4: k.idNumber })
                    )}{' '}
                    · {k.dob ? t('kycBorn', { date: k.dob.split('-').reverse().join('/') }) : t('kycNoDob')} ·{' '}
                    <a href={`tel:+91${k.phone}`} className="text-accent hover:underline">
                      +91 {k.phone}
                    </a>
                  </div>
                  <div className="mt-1 text-xs break-all text-zinc-500">
                    {k.email} · {ago(k.createdAt)}
                  </div>
                </div>
                <div className="flex gap-2">
                  {k.status !== 'approved' ? (
                    <Button size="sm" variant="primary" onClick={() => decide(k, true)}>
                      {t('kycApprove')}
                    </Button>
                  ) : null}
                  {k.status !== 'rejected' ? (
                    <Button size="sm" onClick={() => decide(k, false)}>
                      {t(k.status === 'approved' ? 'kycRemove' : 'kycReject')}
                    </Button>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState icon={<IdCard className="size-8" />} title={t('kycNone')} />
        )}
      </Card>
    </RequirePermission>
  );
}
