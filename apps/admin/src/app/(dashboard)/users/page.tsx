'use client';

import { UserPlus } from 'lucide-react';
import { useState } from 'react';

import { RequirePermission } from '@/components/RequirePermission';
import { useToast } from '@/components/toast';
import { Badge, Button, Card, CardHeader, Field, Input, Modal, PageHeader, Select, Td, Th } from '@/components/ui';
import { useT } from '@/lib/i18n';
import { useStore } from '@/lib/store';
import type { Role } from '@/lib/types';
import { useFormat } from '@/lib/use-format';

const ROLES: Role[] = ['admin', 'editor', 'reporter'];

export default function UsersPage() {
  const { db, user: me, updateUser } = useStore();
  const toast = useToast();
  const t = useT();
  const { date, roleName, roleHelp } = useFormat();
  const [inviting, setInviting] = useState(false);
  const activeAdmins = db.users.filter((u) => u.role === 'admin' && u.active && !u.pending).length;

  return (
    <RequirePermission permission="users.manage">
      <PageHeader
        title={t('nav_users')}
        description={t('usersDesc')}
        actions={
          <Button variant="primary" icon={<UserPlus className="size-4" />} onClick={() => setInviting(true)}>
            {t('invite')}
          </Button>
        }
      />

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px]">
            <thead className="border-b border-zinc-100 bg-zinc-50/60">
              <tr>
                <Th>{t('colName')}</Th>
                <Th>{t('colRole')}</Th>
                <Th>{t('colStatus')}</Th>
                <Th>{t('colInvited')}</Th>
                <Th />
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {db.users.map((u) => {
                const isMe = u.id === me?.id;
                const lastAdmin = !u.pending && u.role === 'admin' && u.active && activeAdmins === 1;
                return (
                  <tr key={u.id} className={u.active ? '' : 'opacity-60'}>
                    <Td>
                      <div className="font-medium">
                        {u.name} {isMe ? <span className="text-xs text-zinc-500">{t('you')}</span> : null}
                      </div>
                      <div className="text-xs text-zinc-500">{u.email}</div>
                    </Td>
                    <Td>
                      <Select
                        aria-label={t('roleFor', { name: u.name })}
                        className="h-8 w-32 text-xs"
                        value={u.role}
                        disabled={lastAdmin}
                        title={lastAdmin ? t('keepOneAdmin') : undefined}
                        onChange={(e) => {
                          updateUser(u.id, { role: e.target.value as Role });
                          toast(t('tRoleChanged', { name: u.name, role: roleName(e.target.value as Role) }));
                        }}
                      >
                        {ROLES.map((r) => (
                          <option key={r} value={r}>
                            {roleName(r)}
                          </option>
                        ))}
                      </Select>
                    </Td>
                    <Td>
                      {u.pending ? (
                        <Badge tone="amber">{t('invitePending')}</Badge>
                      ) : u.active ? (
                        <Badge tone="green">{t('active')}</Badge>
                      ) : (
                        <Badge>{t('deactivated')}</Badge>
                      )}
                    </Td>
                    <Td className="text-xs text-zinc-600">{date(u.invitedAt)}</Td>
                    <Td className="text-right">
                      {u.pending ? (
                        <Button
                          size="sm"
                          variant="danger"
                          onClick={() => {
                            updateUser(u.id, { active: false });
                            toast(t('tInviteCancelled', { name: u.name }));
                          }}
                        >
                          {t('cancelInvite')}
                        </Button>
                      ) : !isMe && !lastAdmin ? (
                        <Button
                          size="sm"
                          variant={u.active ? 'danger' : 'secondary'}
                          onClick={() => {
                            updateUser(u.id, { active: !u.active });
                            toast(u.active ? t('tDeactivatedUser', { name: u.name }) : t('tReactivated', { name: u.name }));
                          }}
                        >
                          {u.active ? t('deactivate') : t('reactivate')}
                        </Button>
                      ) : null}
                    </Td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>

      <Card className="mt-6">
        <CardHeader title={t('whatRolesDo')} />
        <dl className="divide-y divide-zinc-100">
          {ROLES.map((r) => (
            <div key={r} className="flex gap-4 px-5 py-3 text-sm">
              <dt className="w-24 font-semibold">{roleName(r)}</dt>
              <dd className="flex-1 text-zinc-600">{roleHelp(r)}</dd>
            </div>
          ))}
        </dl>
      </Card>

      {inviting ? <InviteModal onClose={() => setInviting(false)} /> : null}
    </RequirePermission>
  );
}

function InviteModal({ onClose }: { onClose: () => void }) {
  const { inviteUser } = useStore();
  const toast = useToast();
  const t = useT();
  const { roleName, roleHelp } = useFormat();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<Role>('reporter');
  const [error, setError] = useState('');

  return (
    <Modal
      open
      title={t('inviteTitle')}
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose}>{t('cancel')}</Button>
          <Button
            variant="primary"
            onClick={() => {
              const res = inviteUser({ name, email, role });
              if (!res.ok) return setError(t(res.error ?? 'errInviteFields'));
              toast(t('tInvited'));
              onClose();
            }}
          >
            {t('invite')}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <Field label={t('colName')}>
          <Input autoFocus value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
        <Field label={t('email')}>
          <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        </Field>
        <Field label={t('colRole')} hint={roleHelp(role)}>
          <Select value={role} onChange={(e) => setRole(e.target.value as Role)}>
            {ROLES.map((r) => (
              <option key={r} value={r}>
                {roleName(r)}
              </option>
            ))}
          </Select>
        </Field>
        {error ? <p className="text-sm text-red-700">{error}</p> : null}
      </div>
    </Modal>
  );
}
