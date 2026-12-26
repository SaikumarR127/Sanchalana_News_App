'use client';

import { useState } from 'react';

import { RequirePermission } from '@/components/RequirePermission';
import { useToast } from '@/components/toast';
import { Button, Card, CardHeader, Field, Input, PageHeader, Select, Toggle } from '@/components/ui';
import { useT } from '@/lib/i18n';
import { useStore } from '@/lib/store';
import type { Settings } from '@/lib/types';
import { useFormat } from '@/lib/use-format';

const isUrl = (s: string) => !s || /^https:\/\/\S+\.\S+/.test(s);
const isVersion = (s: string) => /^\d+\.\d+\.\d+$/.test(s);

export default function SettingsPage() {
  const { db, updateSettings } = useStore();
  const toast = useToast();
  const t = useT();
  const { hours, ago } = useFormat();
  const yt = db.youtubeSync;
  const [form, setForm] = useState<Settings>(db.settings);
  const set = <K extends keyof Settings>(k: K, v: Settings[K]) => setForm((f) => ({ ...f, [k]: v }));

  const errors = {
    privacyPolicyUrl: isUrl(form.privacyPolicyUrl) ? '' : t('errHttps'),
    termsUrl: isUrl(form.termsUrl) ? '' : t('errHttps'),
    minAppVersion: isVersion(form.minAppVersion) ? '' : t('errVersion'),
  };
  const invalid = Object.values(errors).some(Boolean);
  const dirty = JSON.stringify(form) !== JSON.stringify(db.settings);

  const save = () => {
    const patch = Object.fromEntries(
      Object.entries(form).filter(([k, v]) => db.settings[k as keyof Settings] !== v),
    ) as Partial<Settings>;
    updateSettings(patch);
    toast(t('tSettingsSaved'));
  };

  return (
    <RequirePermission permission="settings.manage">
      <PageHeader
        title={t('nav_settings')}
        actions={
          <Button variant="primary" disabled={!dirty || invalid} onClick={save}>
            {t('saveChanges')}
          </Button>
        }
      />
      <div className="flex max-w-3xl flex-col gap-6">
        <Card>
          <CardHeader title={t('appLinks')} description={t('appLinksDesc')} />
          <div className="flex flex-col gap-4 p-5">
            <Field label={t('privacyUrl')} hint={errors.privacyPolicyUrl || t('privacyHint')}>
              <Input
                placeholder="https://sanchalananews.com/privacy"
                value={form.privacyPolicyUrl}
                onChange={(e) => set('privacyPolicyUrl', e.target.value.trim())}
                aria-invalid={!!errors.privacyPolicyUrl}
              />
            </Field>
            <Field label={t('termsUrl')} hint={errors.termsUrl || undefined}>
              <Input
                placeholder="https://sanchalananews.com/terms"
                value={form.termsUrl}
                onChange={(e) => set('termsUrl', e.target.value.trim())}
                aria-invalid={!!errors.termsUrl}
              />
            </Field>
          </div>
        </Card>

        <Card>
          <CardHeader title={t('appVersion')} />
          <div className="p-5">
            <Field
              label={t('minVersion')}
              hint={errors.minAppVersion || t('minVersionHint')}
            >
              <Input className="w-40 font-mono" value={form.minAppVersion} onChange={(e) => set('minAppVersion', e.target.value.trim())} />
            </Field>
          </div>
        </Card>

        <Card>
          <CardHeader title={t('breakingNews')} />
          <div className="flex flex-col gap-4 p-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="text-sm font-medium">{t('autoSend')}</div>
                <div className="text-xs text-zinc-500">{t('autoSendDesc')}</div>
              </div>
              <Toggle label={t('autoSend')} checked={form.autoPushBreaking} onChange={(v) => set('autoPushBreaking', v)} />
            </div>
            <Field label={t('defaultBreaking')}>
              <Select className="w-40" value={form.breakingDefaultHours} onChange={(e) => set('breakingDefaultHours', Number(e.target.value))}>
                {[1, 2, 3, 6, 12, 24].map((h) => (
                  <option key={h} value={h}>
                    {hours(h)}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
        </Card>

        <Card>
          <CardHeader title={t('contentSync')} description={t('contentSyncDesc')} />
          <div className="flex flex-col gap-4 p-5">
            <Field label={t('syncedAs')}>
              <Select
                className="w-52"
                value={form.syncedArticlesStatus}
                onChange={(e) => set('syncedArticlesStatus', e.target.value as Settings['syncedArticlesStatus'])}
              >
                <option value="draft">{t('asDrafts')}</option>
                <option value="published">{t('asPublished')}</option>
              </Select>
            </Field>
            <Field label={t('websiteSource')} hint={t('websiteSourceHint')}>
              <Input value={form.websiteFeedUrl} onChange={(e) => set('websiteFeedUrl', e.target.value.trim())} />
            </Field>
            <Field
              label={t('youtubeChannel')}
              hint={
                !yt
                  ? t('ytSyncNotSetUp')
                  : yt.error
                    ? t('ytSyncFailed', { ago: ago(yt.checkedAt), msg: yt.error })
                    : t('ytSyncOk', { ago: ago(yt.checkedAt), n: yt.added })
              }
            >
              <Input value={form.youtubeChannelUrl} onChange={(e) => set('youtubeChannelUrl', e.target.value.trim())} />
            </Field>
          </div>
        </Card>
      </div>
    </RequirePermission>
  );
}
