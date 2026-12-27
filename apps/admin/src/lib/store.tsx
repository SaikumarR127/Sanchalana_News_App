'use client';

// Dashboard data, backed by Supabase.
//
// After sign-in the whole newsroom dataset is loaded into `db` (it is small).
// Every action updates `db` straight away (optimistic UI), then writes to
// Supabase; if the write is refused (row level security, validation) the error
// is shown and `db` is reloaded from the server at once, which rolls the change
// back. After successful writes `db` is reloaded too, to pick up values the
// database fills in (timestamps, automatic pushes, audit entries). Reloads wait
// until no write is in flight, so they never undo a change still being saved.
//
// The audit log is written by database triggers, not by this file.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';

import { useToast } from '@/components/toast';

import { useT, type TKey } from './i18n';
import { BASE_PATH, STAFF_USERNAME_DOMAIN } from './base-path';
import { AUTH_STORAGE_KEY, staffFetch, supabase } from './supabase';
import type {
  Article,
  ArticleStatus,
  AuditEntry,
  Category,
  ContentRef,
  ContentReport,
  Db,
  HomeSection,
  KycRequest,
  PushNotification,
  Role,
  Settings,
  User,
  Video,
  ViewerVideo,
} from './types';

type Status = 'loading' | 'signedOut' | 'notStaff' | 'recovery' | 'ready';

export type PushInput = {
  title: string;
  body: string;
  target: PushNotification['target'];
  mode: 'now' | 'schedule' | 'draft';
  scheduledAt?: string | null;
};

type AuthResult = { ok: boolean; error?: TKey; detail?: string };

type Store = {
  status: Status;
  db: Db;
  user: User | null;
  /** Email of the signed-in account, also when it is not staff. */
  email: string | null;

  signIn: (email: string, password: string) => Promise<AuthResult>;
  signUp: (email: string, password: string) => Promise<AuthResult & { needsConfirm?: boolean }>;
  sendPasswordReset: (email: string) => Promise<AuthResult>;
  setNewPassword: (password: string) => Promise<AuthResult>;
  signOut: () => void;

  createArticle: () => string;
  saveArticle: (a: Article) => void;
  setArticleStatus: (id: string, status: ArticleStatus) => void;
  setBreaking: (id: string, on: boolean, hours?: number) => void;
  deleteArticle: (id: string) => void;

  addVideo: (v: Pick<Video, 'youtubeId' | 'kind' | 'title' | 'categoryId'>) => { ok: boolean; error?: TKey };
  updateVideo: (id: string, patch: Partial<Video>) => void;
  removeVideo: (id: string) => void;

  acceptViewerVideo: (id: string) => void;
  /** Rejects or takes down: permanently deletes the file from Google Drive too. */
  deleteViewerVideo: (id: string) => void;
  /** Allows a reader to upload videos, or not. */
  reviewKyc: (request: KycRequest, approve: boolean, onSaved: () => void) => void;

  setHomeSections: (sections: HomeSection[]) => void;
  setCategories: (categories: Category[]) => void;

  createPush: (input: PushInput) => void;
  cancelPush: (id: string) => void;

  updateReport: (id: string, patch: Pick<ContentReport, 'status' | 'resolutionNote'>) => void;

  inviteUser: (input: { name: string; email: string; role: Role }) => { ok: boolean; error?: TKey };
  updateUser: (id: string, patch: Partial<Pick<User, 'role' | 'active'>>) => void;

  updateSettings: (patch: Partial<Settings>) => void;
};

// ───────────────────────────────────────────────────────────── mapping ──
/* eslint-disable @typescript-eslint/no-explicit-any -- rows come untyped from PostgREST */
const toArticle = (r: any): Article => ({
  id: r.id,
  slug: r.slug,
  title: r.title,
  summary: r.summary,
  body: r.body?.length ? r.body : [''],
  categoryId: r.category_id,
  author: r.author,
  authorId: r.author_id,
  coverUrl: r.cover_url,
  sourceUrl: r.source_url,
  origin: r.origin,
  status: r.status,
  isBreaking: r.is_breaking,
  breakingExpiresAt: r.breaking_expires_at,
  relatedVideoIds: r.related_video_ids ?? [],
  createdAt: r.created_at,
  updatedAt: r.updated_at,
  publishedAt: r.published_at,
});

const toVideo = (r: any): Video => ({
  id: r.id,
  youtubeId: r.id,
  kind: r.kind,
  title: r.title,
  categoryId: r.category_id,
  featured: r.featured,
  hidden: r.hidden,
  origin: r.origin,
  publishedAt: r.published_at,
  addedAt: r.added_at,
});

const toViewerVideo = (r: any): ViewerVideo => ({
  id: r.id,
  title: r.title,
  poster: r.poster,
  status: r.status,
  sender: r.sender?.email ?? '',
  kyc: r.sender?.phone
    ? { name: r.sender.name, phone: r.sender.phone, idType: r.sender.id_type, idLast4: r.sender.id_last4 }
    : null,
  createdAt: r.created_at,
  publishedAt: r.published_at,
});

const toKycRequest = (r: any): KycRequest => ({
  userId: r.user_id,
  email: r.email,
  name: r.name,
  phone: r.phone,
  dob: r.dob,
  idType: r.id_type,
  idNumber: r.id_number,
  status: r.status,
  createdAt: r.created_at,
});

const toTarget = (type: string | null, id: string | null): ContentRef | null =>
  type && id ? { type: type as ContentRef['type'], id } : null;

const toPush = (r: any): PushNotification => ({
  id: r.id,
  title: r.title,
  body: r.body,
  target: toTarget(r.target_type, r.target_id),
  audience: r.audience,
  status: r.status,
  auto: r.auto,
  scheduledAt: r.scheduled_at,
  sentAt: r.sent_at,
  createdBy: r.created_by,
  createdAt: r.created_at,
});

const toReport = (r: any): ContentReport => ({
  id: r.id,
  target: toTarget(r.target_type, r.target_id)!,
  reason: r.reason,
  details: r.details,
  status: r.status,
  resolutionNote: r.resolution_note,
  createdAt: r.created_at,
  handledBy: r.handled_by,
});

const toUser = (r: any): User => ({
  id: r.id,
  name: r.name,
  email: r.email,
  role: r.role,
  active: r.active,
  invitedAt: r.invited_at,
  pending: false,
});

const INVITE_PREFIX = 'invite:';
const inviteToUser = (r: any): User => ({
  id: INVITE_PREFIX + r.email,
  name: r.name,
  email: r.email,
  role: r.role,
  active: true,
  invitedAt: r.invited_at,
  pending: true,
});

const toAudit = (r: any): AuditEntry => ({
  id: String(r.id),
  at: r.at,
  actorId: r.actor_id ?? 'system',
  actorName: r.actor_name,
  action: r.action,
  entity: r.entity,
  detail: r.detail,
});

const toSettings = (r: any): Settings => ({
  privacyPolicyUrl: r?.privacy_policy_url ?? '',
  termsUrl: r?.terms_url ?? '',
  minAppVersion: r?.min_app_version ?? '1.0.0',
  autoPushBreaking: r?.auto_push_breaking ?? true,
  breakingDefaultHours: r?.breaking_default_hours ?? 6,
  syncedArticlesStatus: r?.synced_articles_status ?? 'draft',
  websiteFeedUrl: r?.website_feed_url ?? '',
  youtubeChannelUrl: r?.youtube_channel_url ?? '',
});
/* eslint-enable @typescript-eslint/no-explicit-any */

const SETTINGS_COLUMNS: Record<keyof Settings, string> = {
  privacyPolicyUrl: 'privacy_policy_url',
  termsUrl: 'terms_url',
  minAppVersion: 'min_app_version',
  autoPushBreaking: 'auto_push_breaking',
  breakingDefaultHours: 'breaking_default_hours',
  syncedArticlesStatus: 'synced_articles_status',
  websiteFeedUrl: 'website_feed_url',
  youtubeChannelUrl: 'youtube_channel_url',
};

const VIDEO_COLUMNS: Partial<Record<keyof Video, string>> = {
  title: 'title',
  kind: 'kind',
  categoryId: 'category_id',
  featured: 'featured',
  hidden: 'hidden',
};

const EMPTY_DB: Db = {
  articles: [],
  videos: [],
  viewerVideos: [],
  kycRequests: [],
  categories: [],
  homeSections: [],
  notifications: [],
  reports: [],
  users: [],
  audit: [],
  settings: toSettings(null),
  youtubeSync: null,
};

type Res = { error: { message: string; code?: string } | null };

async function fetchDb(role: Role): Promise<Db> {
  const all = <T,>(p: PromiseLike<{ data: T[] | null; error: { message: string } | null }>) =>
    Promise.resolve(p).then((r) => {
      if (r.error) throw new Error(r.error.message);
      return r.data ?? [];
    });
  const isAdmin = role === 'admin';
  const isEditor = role === 'admin' || role === 'editor';
  const [articles, videos, categories, sections, pushes, reports, profiles, invites, audit, settings] = await Promise.all([
    all(supabase.from('articles').select('*').order('updated_at', { ascending: false })),
    all(supabase.from('videos').select('*').order('added_at', { ascending: false })),
    all(supabase.from('categories').select('*').order('sort_order')),
    all(supabase.from('home_sections').select('*').order('sort_order')),
    all(supabase.from('push_notifications').select('*').order('created_at', { ascending: false }).limit(200)),
    isEditor ? all(supabase.from('content_reports').select('*').order('created_at', { ascending: false }).limit(500)) : [],
    isAdmin ? all(supabase.from('profiles').select('*').order('invited_at')) : [],
    isAdmin ? all(supabase.from('staff_invites').select('*').order('invited_at')) : [],
    isAdmin ? all(supabase.from('audit_log').select('*').order('at', { ascending: false }).limit(500)) : [],
    all(supabase.from('app_settings').select('*').limit(1)),
  ]);
  // Optional: the table only exists once 0003_youtube_sync.sql has run, so a failure just hides the status.
  const sync = await supabase.from('sync_status').select('*').maybeSingle();
  // Same for 0004_viewer_videos.sql. Reporters don't review, so row level security gives them no senders.
  const [viewerVideos, senders, kyc] = await Promise.all([
    isEditor
      ? supabase
          .from('viewer_videos')
          .select('id, title, poster, status, created_at, published_at')
          .neq('status', 'uploading')
          .order('created_at', { ascending: false })
          .limit(200)
      : { data: null },
    isEditor ? supabase.rpc('viewer_video_senders') : { data: null },
    isAdmin ? supabase.rpc('viewer_kyc_requests') : { data: null },
  ]);
  const senderOf = new Map(((senders.data ?? []) as { id: string }[]).map((s) => [s.id, s]));
  return {
    articles: articles.map(toArticle),
    videos: videos.map(toVideo),
    viewerVideos: (viewerVideos.data ?? []).map((v) => toViewerVideo({ ...v, sender: senderOf.get(v.id) })),
    kycRequests: ((kyc.data ?? []) as unknown[]).map(toKycRequest),
    categories: categories.map((c) => ({
      id: c.id,
      nameEn: c.name_en,
      nameKn: c.name_kn,
      order: c.sort_order,
      visible: c.visible,
    })),
    homeSections: sections.map((s) => ({ key: s.key, enabled: s.enabled })),
    notifications: pushes.map(toPush),
    reports: reports.map(toReport),
    users: [...profiles.map(toUser), ...invites.map(inviteToUser)],
    audit: audit.map(toAudit),
    settings: toSettings(settings[0]),
    youtubeSync: sync.data
      ? { checkedAt: sync.data.youtube_checked_at, added: sync.data.youtube_added, error: sync.data.youtube_error }
      : null,
  };
}

function authError(message: string, code?: string): AuthResult {
  const m = message.toLowerCase();
  if (code === 'invalid_credentials' || m.includes('invalid login')) return { ok: false, error: 'errLogin' };
  if (code === 'email_not_confirmed' || m.includes('not confirmed')) return { ok: false, error: 'errNotConfirmed' };
  if (code === 'weak_password' || m.includes('password should')) return { ok: false, error: 'errPassword' };
  if (code?.includes('rate_limit') || m.includes('rate limit')) return { ok: false, error: 'errRateLimit' };
  return { ok: false, error: 'errGeneric', detail: message };
}

const StoreContext = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const t = useT();
  const toast = useToast();
  const [status, setStatus] = useState<Status>('loading');
  const [db, setDb] = useState<Db>(EMPTY_DB);
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<{ id: string; email: string } | null | undefined>(undefined);
  const recovering = useRef(false);
  /** Writes still waiting for Supabase, and a counter bumped by each new write. */
  const pending = useRef(0);
  const writeGen = useRef(0);
  const loadRef = useRef<(userId: string) => Promise<void>>(async () => {});

  // Session changes: a different account (or none) resets and reloads the data.
  useEffect(() => {
    let lastId: string | null | undefined;
    const { data } = supabase.auth.onAuthStateChange((event, s) => {
      if (event === 'PASSWORD_RECOVERY') recovering.current = true;
      const id = s?.user.id ?? null;
      if (id !== lastId) {
        // Another account (or none): drop the previous person's data at once.
        setUser(null);
        setDb(EMPTY_DB);
        setStatus(id ? 'loading' : 'signedOut');
        lastId = id;
        // Supabase calls must not be awaited inside this callback, so load right after it.
        if (id) setTimeout(() => void loadRef.current(id), 0);
      }
      setSession(s ? { id: s.user.id, email: s.user.email ?? '' } : null);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  const load = useCallback(
    async (userId: string) => {
      const { data: profile, error } = await supabase.from('profiles').select('*').eq('id', userId).maybeSingle();
      if (error) {
        toast(t('errLoad', { msg: error.message }), 'error');
        return;
      }
      if (!profile || !profile.active) {
        setUser(null);
        setStatus(recovering.current ? 'recovery' : 'notStaff');
        return;
      }
      const me = toUser(profile);
      const gen = writeGen.current;
      try {
        const next = await fetchDb(me.role);
        // A write started meanwhile: this snapshot would undo its optimistic change; its own reload follows.
        if (gen !== writeGen.current || pending.current > 0) return;
        setUser(me);
        setDb(next);
        setStatus(recovering.current ? 'recovery' : 'ready');
      } catch (e) {
        toast(t('errLoad', { msg: (e as Error).message }), 'error');
      }
    },
    [t, toast],
  );

  useEffect(() => {
    loadRef.current = load;
  });
  const sessionId = session?.id;

  // Pick up changes made by colleagues when coming back to the tab.
  useEffect(() => {
    if (!sessionId) return;
    const onVisible = () => document.visibilityState === 'visible' && void load(sessionId);
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [sessionId, load]);

  // Reload shortly after writes; several quick edits share one reload.
  const reloadTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const scheduleReload = useCallback(
    (delay = 400) => {
      if (!sessionId) return;
      if (reloadTimer.current) clearTimeout(reloadTimer.current);
      reloadTimer.current = setTimeout(() => void load(sessionId), delay);
    },
    [sessionId, load],
  );

  /**
   * Apply a change locally now, then send it to Supabase. A refused write is
   * rolled back by reloading the server's data at once (when no other write is
   * still in flight, so their optimistic changes are not undone).
   */
  const commit = useCallback(
    (local: (d: Db) => Db, remote: () => PromiseLike<Res>, onSaved?: () => void) => {
      setDb(local);
      pending.current++;
      writeGen.current++;
      const settle = (msg?: string) => {
        pending.current--;
        if (msg) toast(t('errSave', { msg }), 'error');
        else onSaved?.();
        if (pending.current === 0) scheduleReload(msg ? 0 : 400);
      };
      Promise.resolve(remote()).then(
        ({ error }) => settle(error?.message),
        (e: Error) => settle(e.message),
      );
    },
    [t, toast, scheduleReload],
  );

  const store = useMemo<Store>(() => {
    const patchArticle = (id: string, patch: (a: Article) => Article) => (d: Db) => ({
      ...d,
      articles: d.articles.map((x) => (x.id === id ? patch(x) : x)),
    });
    const nowIso = () => new Date().toISOString();

    return {
      status,
      db,
      user,
      email: session?.email ?? null,

      signIn: async (email, password) => {
        // A username without "@" (the shared "admin" login) is stored as <username>@STAFF_USERNAME_DOMAIN.
        const id = email.trim().toLowerCase();
        const { error } = await supabase.auth.signInWithPassword({
          email: id.includes('@') ? id : `${id}@${STAFF_USERNAME_DOMAIN}`,
          password,
        });
        if (error) return authError(error.message, error.code);
        void supabase.rpc('log_sign_in');
        return { ok: true };
      },
      signUp: async (email, password) => {
        if (password.length < 8) return { ok: false, error: 'errPassword' };
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: { emailRedirectTo: `${window.location.origin}${BASE_PATH}` },
        });
        if (error) return authError(error.message, error.code);
        return { ok: true, needsConfirm: !data.session };
      },
      sendPasswordReset: async (email) => {
        const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
          redirectTo: `${window.location.origin}${BASE_PATH}/login`,
        });
        return error ? authError(error.message, error.code) : { ok: true };
      },
      setNewPassword: async (password) => {
        if (password.length < 8) return { ok: false, error: 'errPassword' };
        const { error } = await supabase.auth.updateUser({ password });
        if (error) return authError(error.message, error.code);
        recovering.current = false;
        setStatus(user ? 'ready' : 'notStaff');
        return { ok: true };
      },
      signOut: () => {
        // Leave the dashboard at once; don't wait for Supabase or the network.
        recovering.current = false;
        setUser(null);
        setDb(EMPTY_DB);
        setStatus('signedOut');
        // 'local' removes the session from this browser before asking the
        // server to revoke it, so a network problem can't keep you signed in.
        const done = supabase.auth.signOut({ scope: 'local' }).catch(() => undefined);
        // Belt and braces: if the call hangs or fails, drop the stored session ourselves.
        void Promise.race([done, new Promise((r) => setTimeout(r, 3000))]).then(() => {
          localStorage.removeItem(AUTH_STORAGE_KEY);
        });
      },

      createArticle: () => {
        const id = crypto.randomUUID();
        const t0 = nowIso();
        commit(
          (d) => ({
            ...d,
            articles: [
              {
                id,
                slug: id,
                title: '',
                summary: '',
                body: [''],
                categoryId: 'state',
                author: user?.name ?? '',
                authorId: user?.id ?? null,
                coverUrl: null,
                sourceUrl: null,
                origin: 'manual',
                status: 'draft',
                isBreaking: false,
                breakingExpiresAt: null,
                relatedVideoIds: [],
                createdAt: t0,
                updatedAt: t0,
                publishedAt: null,
              },
              ...d.articles,
            ],
          }),
          () => supabase.from('articles').insert({ id, slug: id, category_id: 'state', body: [''], status: 'draft' }),
        );
        return id;
      },
      saveArticle: (a) =>
        commit(patchArticle(a.id, () => ({ ...a, updatedAt: nowIso() })), () =>
          supabase
            .from('articles')
            .update({
              title: a.title,
              summary: a.summary,
              body: a.body,
              category_id: a.categoryId,
              author: a.author,
              cover_url: a.coverUrl,
              source_url: a.sourceUrl,
              related_video_ids: a.relatedVideoIds,
            })
            .eq('id', a.id),
        ),
      setArticleStatus: (id, next) =>
        commit(
          patchArticle(id, (x) => ({
            ...x,
            status: next,
            updatedAt: nowIso(),
            publishedAt: next === 'published' ? (x.publishedAt ?? nowIso()) : x.publishedAt,
          })),
          () => supabase.from('articles').update({ status: next }).eq('id', id),
        ),
      setBreaking: (id, on, hours) => {
        const h = hours ?? db.settings.breakingDefaultHours;
        const expires = on ? new Date(Date.now() + h * 3600_000).toISOString() : null;
        commit(
          patchArticle(id, (x) => ({ ...x, isBreaking: on, breakingExpiresAt: expires, updatedAt: nowIso() })),
          () => supabase.from('articles').update({ is_breaking: on, breaking_expires_at: expires }).eq('id', id),
        );
      },
      deleteArticle: (id) =>
        commit(
          (d) => ({ ...d, articles: d.articles.filter((x) => x.id !== id) }),
          () => supabase.from('articles').delete().eq('id', id),
        ),

      addVideo: (v) => {
        if (db.videos.some((x) => x.youtubeId === v.youtubeId)) return { ok: false, error: 'errDuplicate' };
        const t0 = nowIso();
        commit(
          (d) => ({
            ...d,
            videos: [
              { ...v, id: v.youtubeId, featured: false, hidden: false, origin: 'manual', publishedAt: t0, addedAt: t0 },
              ...d.videos,
            ],
          }),
          () =>
            supabase.from('videos').insert({
              id: v.youtubeId,
              kind: v.kind,
              title: v.title,
              category_id: v.categoryId,
              published_at: t0,
            }),
        );
        return { ok: true };
      },
      updateVideo: (id, patch) => {
        const row: Record<string, unknown> = {};
        for (const [k, val] of Object.entries(patch)) {
          const col = VIDEO_COLUMNS[k as keyof Video];
          if (col) row[col] = val;
        }
        commit(
          (d) => ({ ...d, videos: d.videos.map((x) => (x.id === id ? { ...x, ...patch } : x)) }),
          () => supabase.from('videos').update(row).eq('id', id),
        );
      },
      removeVideo: (id) =>
        commit(
          (d) => ({ ...d, videos: d.videos.filter((x) => x.id !== id) }),
          () => supabase.from('videos').delete().eq('id', id),
        ),

      acceptViewerVideo: (id) =>
        commit(
          (d) => ({
            ...d,
            viewerVideos: d.viewerVideos.map((v) => (v.id === id ? { ...v, status: 'approved', publishedAt: nowIso() } : v)),
          }),
          () => supabase.from('viewer_videos').update({ status: 'approved' }).eq('id', id),
        ),
      deleteViewerVideo: (id) =>
        commit(
          (d) => ({ ...d, viewerVideos: d.viewerVideos.filter((v) => v.id !== id) }),
          () => staffFetch(`/viewer-videos/${id}`, { method: 'DELETE' }).then(() => ({ error: null })),
        ),

      reviewKyc: ({ userId, name, idNumber }, approve, onSaved) =>
        commit(
          (d) => ({
            ...d,
            kycRequests: d.kycRequests.map((k) => (k.userId === userId ? { ...k, status: approve ? 'approved' : 'rejected' } : k)),
          }),
          () => supabase.rpc('review_viewer_kyc', { p_user: userId, p_approve: approve, p_name: name, p_id_number: idNumber }),
          onSaved,
        ),

      setHomeSections: (sections) =>
        commit(
          (d) => ({ ...d, homeSections: sections }),
          () => supabase.rpc('save_home_sections', { sections }),
        ),
      setCategories: (categories) => {
        const ordered = [...categories].sort((a, b) => a.order - b.order);
        commit(
          (d) => ({ ...d, categories: ordered }),
          () =>
            supabase.rpc('save_categories', {
              categories: ordered.map((c) => ({ id: c.id, nameEn: c.nameEn, nameKn: c.nameKn, visible: c.visible })),
            }),
        );
      },

      createPush: (input) => {
        const status: PushNotification['status'] =
          input.mode === 'now' ? 'sent' : input.mode === 'schedule' ? 'scheduled' : 'draft';
        const id = crypto.randomUUID();
        const t0 = nowIso();
        const scheduledAt = status === 'scheduled' ? (input.scheduledAt ?? null) : null;
        commit(
          (d) => ({
            ...d,
            notifications: [
              {
                id,
                title: input.title,
                body: input.body,
                target: input.target,
                audience: 'all_opted_in',
                status,
                auto: false,
                scheduledAt,
                sentAt: status === 'sent' ? t0 : null,
                createdBy: user?.name ?? '',
                createdAt: t0,
              },
              ...d.notifications,
            ],
          }),
          () =>
            supabase.from('push_notifications').insert({
              id,
              title: input.title,
              body: input.body,
              target_type: input.target?.type ?? null,
              target_id: input.target?.id ?? null,
              status,
              scheduled_at: scheduledAt,
            }),
        );
      },
      cancelPush: (id) =>
        commit(
          (d) => ({ ...d, notifications: d.notifications.map((n) => (n.id === id ? { ...n, status: 'cancelled' } : n)) }),
          () => supabase.from('push_notifications').update({ status: 'cancelled' }).eq('id', id),
        ),

      updateReport: (id, patch) =>
        commit(
          (d) => ({
            ...d,
            reports: d.reports.map((r) => (r.id === id ? { ...r, ...patch, handledBy: user?.name ?? null } : r)),
          }),
          () =>
            supabase.from('content_reports').update({ status: patch.status, resolution_note: patch.resolutionNote }).eq('id', id),
        ),

      inviteUser: ({ name, email, role }) => {
        const e = email.trim().toLowerCase();
        if (!name.trim() || !/^\S+@\S+\.\S+$/.test(e)) return { ok: false, error: 'errInviteFields' };
        if (db.users.some((u) => u.email === e)) return { ok: false, error: 'errInviteExists' };
        const invite = { email: e, name: name.trim(), role, invited_at: nowIso() };
        commit(
          (d) => ({ ...d, users: [...d.users, inviteToUser(invite)] }),
          () => supabase.from('staff_invites').insert({ email: e, name: invite.name, role }),
        );
        return { ok: true };
      },
      updateUser: (id, patch) => {
        const local = (d: Db) => ({
          ...d,
          users:
            id.startsWith(INVITE_PREFIX) && patch.active === false
              ? d.users.filter((u) => u.id !== id)
              : d.users.map((u) => (u.id === id ? { ...u, ...patch } : u)),
        });
        if (id.startsWith(INVITE_PREFIX)) {
          const email = id.slice(INVITE_PREFIX.length);
          commit(local, () =>
            patch.active === false
              ? supabase.from('staff_invites').delete().eq('email', email)
              : supabase.from('staff_invites').update({ role: patch.role }).eq('email', email),
          );
          return;
        }
        commit(local, () => supabase.from('profiles').update(patch).eq('id', id));
      },

      updateSettings: (patch) => {
        const row: Record<string, unknown> = {};
        for (const [k, val] of Object.entries(patch)) row[SETTINGS_COLUMNS[k as keyof Settings]] = val;
        commit(
          (d) => ({ ...d, settings: { ...d.settings, ...patch } }),
          () => supabase.from('app_settings').update(row).eq('id', true),
        );
      },
    };
  }, [status, db, user, session?.email, commit]);

  return <StoreContext.Provider value={store}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const s = useContext(StoreContext);
  if (!s) throw new Error('useStore must be used inside StoreProvider');
  return s;
}
