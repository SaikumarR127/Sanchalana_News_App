'use client';

import { ScrollText } from 'lucide-react';
import { useMemo, useState } from 'react';

import { RequirePermission } from '@/components/RequirePermission';
import { Card, EmptyState, PageHeader, Select, Td, Th } from '@/components/ui';
import { useT } from '@/lib/i18n';
import { useStore } from '@/lib/store';
import { useFormat } from '@/lib/use-format';

export default function AuditPage() {
  const { db } = useStore();
  const t = useT();
  const { date } = useFormat();
  const [actor, setActor] = useState('all');
  const [entity, setEntity] = useState('all');

  const entities = useMemo(() => [...new Set(db.audit.map((a) => a.entity))].sort(), [db.audit]);
  const actors = useMemo(() => [...new Set(db.audit.map((a) => a.actorName))].sort(), [db.audit]);
  const rows = db.audit.filter((a) => (actor === 'all' || a.actorName === actor) && (entity === 'all' || a.entity === entity));

  return (
    <RequirePermission permission="audit.view">
      <PageHeader
        title={t('nav_audit')}
        description={t('auditDesc')}
        actions={
          <>
            <Select value={actor} onChange={(e) => setActor(e.target.value)} className="w-40">
              <option value="all">{t('allPeople')}</option>
              {actors.map((a) => (
                <option key={a}>{a}</option>
              ))}
            </Select>
            <Select value={entity} onChange={(e) => setEntity(e.target.value)} className="w-40">
              <option value="all">{t('allAreas')}</option>
              {entities.map((e) => (
                <option key={e}>{e}</option>
              ))}
            </Select>
          </>
        }
      />
      <Card className="overflow-hidden">
        {rows.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px]">
              <thead className="border-b border-zinc-100 bg-zinc-50/60">
                <tr>
                  <Th>{t('colWhen')}</Th>
                  <Th>{t('colWho')}</Th>
                  <Th>{t('colAction')}</Th>
                  <Th>{t('colArea')}</Th>
                  <Th>{t('colItem')}</Th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {rows.map((a) => (
                  <tr key={a.id}>
                    <Td className="text-xs whitespace-nowrap text-zinc-600">{date(a.at, true)}</Td>
                    <Td className="text-sm font-medium">{a.actorName}</Td>
                    <Td className="text-sm">{a.action}</Td>
                    <Td className="text-xs text-zinc-600">{a.entity}</Td>
                    <Td className="kn max-w-72 truncate text-sm text-zinc-600">{a.detail}</Td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState icon={<ScrollText className="size-8" />} title={t('noAudit')}>
            {t('noAuditHint')}
          </EmptyState>
        )}
      </Card>
    </RequirePermission>
  );
}
