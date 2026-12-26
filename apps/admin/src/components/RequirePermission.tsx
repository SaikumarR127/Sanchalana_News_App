'use client';

import { Lock } from 'lucide-react';
import type { ReactNode } from 'react';

import { useT } from '@/lib/i18n';
import { can, type Permission } from '@/lib/permissions';
import { useStore } from '@/lib/store';

import { Card, EmptyState } from './ui';

/** Page-level guard for links opened directly by someone whose role lacks access. */
export function RequirePermission({ permission, children }: { permission: Permission; children: ReactNode }) {
  const { user } = useStore();
  const t = useT();
  if (can(user?.role, permission)) return <>{children}</>;
  return (
    <Card>
      <EmptyState icon={<Lock className="size-8" />} title={t('noAccessTitle')}>
        {t('noAccessBody')}
      </EmptyState>
    </Card>
  );
}
