// Data access for the app. Every screen reads through these functions, which
// query Supabase as the public (anon) role. Row Level Security limits that role
// to published articles, visible videos and sent notifications, and the column
// lists below match what supabase/migrations/0001_schema.sql grants to it.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

import type { KycStatus } from './kyc';
import type {
  AppConfig,
  Article,
  BreakingItem,
  Category,
  CategoryId,
  ContentRef,
  HomeSectionKey,
  NotificationItem,
  Page,
  Video,
  VideoKind,
  ViewerVideo,
} from './types';
import { siteOrigin } from '@/state/auth';
import { authClient, supabase } from './supabase';

const ARTICLE_COLS =
  'id, slug, title, summary, body, category_id, author, publisher, cover_url, source_url, is_breaking, breaking_expires_at, related_video_ids, updated_at, published_at';
const VIDEO_COLS = 'id, kind, title, category_id, featured, likes, published_at';

type ArticleRow = {
  id: string;
  slug: string;
  title: string;
  summary: string;
  body: string[];
  category_id: string;
  author: string;
  publisher: string;
  cover_url: string | null;
  source_url: string | null;
  is_breaking: boolean;
  breaking_expires_at: string | null;
  related_video_ids: string[];
  updated_at: string;
  published_at: string | null;
};

type VideoRow = {
  id: string;
  kind: VideoKind;
  title: string;
  category_id: string | null;
  featured: boolean;
  likes: number;
  published_at: string | null;
};

function check<T>(res: { data: T | null; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data as T;
}

const toArticle = (r: ArticleRow): Article => {
  const published = r.published_at ?? r.updated_at;
  // Show "updated" only when the story changed after it went out.
  const edited = Date.parse(r.updated_at) - Date.parse(published) > 5 * 60_000;
  return {
    id: r.id,
    slug: r.slug,
    title: r.title,
    summary: r.summary,
    body: r.body,
    categoryId: r.category_id as Article['categoryId'],
    author: r.author,
    publisher: r.publisher,
    publishedAt: published,
    updatedAt: edited ? r.updated_at : null,
    coverUrl: r.cover_url,
    sourceUrl: r.source_url ?? '',
    isBreaking: r.is_breaking,
    breakingExpiresAt: r.breaking_expires_at,
    relatedVideoIds: r.related_video_ids,
  };
};

const toVideo = (r: VideoRow): Video => ({
  id: r.id,
  youtubeId: r.id,
  kind: r.kind,
  title: r.title,
  publishedAt: r.published_at,
  categoryId: r.category_id as Video['categoryId'],
  featured: r.featured,
  likes: r.likes,
});

// ── categories
// Screens read categories synchronously, so the list is cached here: it starts
// with the built-in names and is refreshed from Supabase with the app config.
const ALL: Category = { id: 'all', nameEn: 'All', nameKn: 'ಎಲ್ಲಾ' };
let categoryCache: Category[] = [
  ALL,
  { id: 'politics', nameEn: 'Politics', nameKn: 'ರಾಜಕೀಯ' },
  { id: 'state', nameEn: 'State', nameKn: 'ರಾಜ್ಯ' },
  { id: 'national', nameEn: 'National', nameKn: 'ರಾಷ್ಟ್ರೀಯ' },
  { id: 'sports', nameEn: 'Sports', nameKn: 'ಕ್ರೀಡೆ' },
  { id: 'cinema', nameEn: 'Cinema', nameKn: 'ಸಿನಿಮಾ' },
  { id: 'business', nameEn: 'Business', nameKn: 'ವಾಣಿಜ್ಯ' },
  { id: 'crime', nameEn: 'Crime', nameKn: 'ಅಪರಾಧ' },
];

export function getCategories() {
  return categoryCache;
}

async function loadCategories() {
  const rows = check(
    await supabase.from('categories').select('id, name_en, name_kn').order('sort_order'),
  ) as { id: string; name_en: string; name_kn: string }[];
  categoryCache = [ALL, ...rows.map((c) => ({ id: c.id as CategoryId, nameEn: c.name_en, nameKn: c.name_kn }))];
}

// ── app config
// Settings, home layout and categories rarely change, so a copy is kept on the device for a few minutes.
const CONFIG_KEY = 'sanchalana.app-config.v1';
const CONFIG_MAX_AGE = 5 * 60_000;
type CachedConfig = { at: number; config: AppConfig; categories: Category[] };

// Reloading the page asks for the newest version, like pull-to-refresh in the app.
let pageReloaded =
  Platform.OS === 'web' &&
  (performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined)?.type === 'reload';

/** `fresh` skips the copy on the device. */
export async function getAppConfig(fresh = false): Promise<AppConfig> {
  if (!fresh && !pageReloaded) {
    const cached = await AsyncStorage.getItem(CONFIG_KEY)
      .then((raw) => (raw ? (JSON.parse(raw) as CachedConfig) : null))
      .catch(() => null);
    const age = cached ? Date.now() - cached.at : -1;
    if (cached && age >= 0 && age < CONFIG_MAX_AGE) {
      categoryCache = cached.categories;
      return cached.config;
    }
  }
  pageReloaded = false;
  const [sections, settings, gotCategories] = await Promise.all([
    supabase.from('home_sections').select('key').eq('enabled', true).order('sort_order'),
    supabase.from('app_settings').select('privacy_policy_url, terms_url, min_app_version, youtube_channel_url').maybeSingle(),
    loadCategories().then(() => true, () => false), // keep the built-in names if this fails
  ]);
  const s = check(settings) as {
    privacy_policy_url: string;
    terms_url: string;
    min_app_version: string;
    youtube_channel_url: string;
  } | null;
  const config: AppConfig = {
    homeSections: (check(sections) as { key: HomeSectionKey }[]).map((r) => r.key),
    privacyPolicyUrl: s?.privacy_policy_url || null,
    termsUrl: s?.terms_url || null,
    minAppVersion: s?.min_app_version || '1.0.0',
    youtubeChannelUrl: s?.youtube_channel_url || 'https://www.youtube.com/@SanchalanaNews-kannada',
  };
  if (gotCategories) {
    const copy: CachedConfig = { at: Date.now(), config, categories: categoryCache };
    AsyncStorage.setItem(CONFIG_KEY, JSON.stringify(copy)).catch(() => {});
  }
  return config;
}

// ── articles
export async function getBreaking(): Promise<BreakingItem[]> {
  const rows = check(
    await supabase
      .from('articles')
      .select('id, title, cover_url, breaking_expires_at, updated_at')
      .eq('status', 'published')
      .eq('is_breaking', true)
      .gt('breaking_expires_at', new Date().toISOString())
      .order('updated_at', { ascending: false })
      .limit(10),
  ) as { id: string; title: string; cover_url: string | null; breaking_expires_at: string; updated_at: string }[];
  return rows.map((a) => ({
    id: `b-${a.id}`,
    title: a.title,
    imageUrl: a.cover_url,
    createdAt: a.updated_at,
    expiresAt: a.breaking_expires_at,
    target: { type: 'article', id: a.id },
  }));
}

// PostgREST filter syntax uses these characters, so they are dropped from search text.
const cleanQuery = (q: string) => q.replace(/[,()*%\\]/g, ' ').trim();

export async function getArticles(opts: {
  categoryId?: CategoryId;
  query?: string;
  cursor?: number | null;
  limit?: number;
}): Promise<Page<Article>> {
  const { categoryId = 'all', query = '', cursor = 0, limit = 6 } = opts;
  const start = cursor ?? 0;
  let req = supabase
    .from('articles')
    .select(ARTICLE_COLS)
    .eq('status', 'published')
    .order('published_at', { ascending: false })
    .range(start, start + limit); // one extra row tells us whether there is a next page
  if (categoryId !== 'all') req = req.eq('category_id', categoryId);
  const q = cleanQuery(query);
  if (q) req = req.or(`title.ilike.*${q}*,summary.ilike.*${q}*`);
  const rows = check(await req) as ArticleRow[];
  return {
    items: rows.slice(0, limit).map(toArticle),
    nextCursor: rows.length > limit ? start + limit : null,
  };
}

export async function getArticle(id: string): Promise<Article | null> {
  const row = check(await supabase.from('articles').select(ARTICLE_COLS).eq('id', id).maybeSingle()) as ArticleRow | null;
  return row ? toArticle(row) : null;
}

// ── videos
export async function getVideos(kind: VideoKind, limit = 20): Promise<Video[]> {
  const rows = check(
    await supabase
      .from('videos')
      .select(VIDEO_COLS)
      .eq('kind', kind)
      .order('featured', { ascending: false })
      .order('published_at', { ascending: false, nullsFirst: false })
      .limit(limit),
  ) as VideoRow[];
  return rows.map(toVideo);
}

export async function getVideo(id: string): Promise<Video | null> {
  const row = check(await supabase.from('videos').select(VIDEO_COLS).eq('id', id).maybeSingle()) as VideoRow | null;
  return row ? toVideo(row) : null;
}

export async function getVideosByIds(ids: string[]): Promise<Video[]> {
  if (!ids.length) return [];
  const rows = check(await supabase.from('videos').select(VIDEO_COLS).in('id', ids)) as VideoRow[];
  const byId = new Map(rows.map((r) => [r.id, toVideo(r)]));
  return ids.map((id) => byId.get(id)).filter((v): v is Video => !!v);
}

// ── viewer videos: recorded by readers, shown once an editor accepts them
const VIEWER_VIDEO_COLS = 'id, title, poster, published_at';
type ViewerVideoRow = { id: string; title: string; poster: string; published_at: string };
const toViewerVideo = (r: ViewerVideoRow): ViewerVideo => ({ id: r.id, title: r.title, poster: r.poster, publishedAt: r.published_at });

// The dashboard's server keeps the files (apps/admin/src/app/api/viewer-videos).
export const viewerVideoUrl = (id = '') => `${siteOrigin()}/admin/api/viewer-videos${id && `/${id}`}`;

export async function getViewerVideos(): Promise<ViewerVideo[]> {
  const rows = check(
    await supabase
      .from('viewer_videos')
      .select(VIEWER_VIDEO_COLS)
      .eq('status', 'approved')
      .order('published_at', { ascending: false })
      .limit(20),
  ) as ViewerVideoRow[];
  return rows.map(toViewerVideo);
}

export async function getViewerVideo(id: string): Promise<ViewerVideo | null> {
  const row = check(
    await supabase.from('viewer_videos').select(VIEWER_VIDEO_COLS).eq('id', id).maybeSingle(),
  ) as ViewerVideoRow | null;
  return row ? toViewerVideo(row) : null;
}

/** May the signed-in reader send videos yet? Includes the name they gave. */
export async function getKyc(): Promise<{ status: KycStatus; name: string }> {
  const rows = check(await authClient.from('viewer_kyc').select('status, name').limit(1)) as { status: KycStatus; name: string }[];
  return rows[0] ?? { status: 'none', name: '' };
}

/** Corrects the name while the request waits. Once an admin has decided, the database changes nothing. */
export async function changeKycName(name: string): Promise<void> {
  const { error } = await authClient.from('viewer_kyc').update({ name }).eq('status', 'pending');
  if (error) throw error;
}

/** Sends the KYC details for an admin to check. */
export async function saveKyc(k: { name: string; phone: string; dob: string; pan: string }): Promise<void> {
  // Correcting rejected details: the old ones go first. The database keeps waiting and approved ones.
  const cleared = await authClient.from('viewer_kyc').delete().eq('status', 'rejected');
  if (cleared.error) throw cleared.error;
  const { error } = await authClient.from('viewer_kyc').insert({
    name: k.name,
    phone: k.phone,
    dob: k.dob,
    id_type: 'pan',
    id_number: k.pan,
  });
  if (error && error.code !== '23505') throw error; // 23505: already done, e.g. in another tab
}

/** Sends a recording for review. Throws with a short reason such as 'limit' or 'signed_out'. */
export async function sendViewerVideo(input: { title: string; poster: string; file: Blob }): Promise<void> {
  const post = async (id = '', body?: object) => {
    // Read each time: the login may have been renewed during a long upload.
    const { data } = await authClient.auth.getSession();
    const res = await fetch(viewerVideoUrl(id), {
      method: 'POST',
      headers: { Authorization: `Bearer ${data.session?.access_token ?? ''}`, 'Content-Type': 'application/json' },
      body: body && JSON.stringify(body),
    });
    const json = await res.json().catch(() => null);
    if (!res.ok) throw new Error(json?.error ?? 'failed');
    return json;
  };
  const { id, uploadUrl } = await post('', {
    title: input.title,
    poster: input.poster,
    type: input.file.type,
    size: input.file.size,
  });
  const upload = await fetch(uploadUrl, { method: 'PUT', body: input.file });
  if (!upload.ok) throw new Error('upload');
  await post(id);
}

// ── notifications inbox: pushes the newsroom has sent
export async function getNotifications(): Promise<NotificationItem[]> {
  const rows = check(
    await supabase
      .from('push_notifications')
      .select('id, title, body, target_type, target_id, auto, sent_at')
      .eq('status', 'sent')
      .not('target_type', 'is', null)
      .order('sent_at', { ascending: false })
      .limit(50),
  ) as {
    id: string;
    title: string;
    body: string;
    target_type: ContentRef['type'];
    target_id: string;
    auto: boolean;
    sent_at: string;
  }[];
  return rows.map((n) => ({
    id: n.id,
    kind: n.auto ? 'breaking' : n.target_type === 'article' ? 'article' : 'video',
    // Automatic breaking pushes are titled "Breaking"; the story headline is the body.
    title: n.auto || !n.title ? n.body : n.title,
    createdAt: n.sent_at,
    target: { type: n.target_type, id: n.target_id },
  }));
}

/** Look up saved items for the Saved screen. */
export async function resolveRefs(refs: ContentRef[]) {
  const articleIds = refs.filter((r) => r.type === 'article').map((r) => r.id);
  const videoIds = refs.filter((r) => r.type !== 'article').map((r) => r.id);
  const [articles, videos] = await Promise.all([
    articleIds.length
      ? supabase.from('articles').select(ARTICLE_COLS).in('id', articleIds).then((r) => (check(r) as ArticleRow[]).map(toArticle))
      : Promise.resolve([] as Article[]),
    getVideosByIds(videoIds),
  ]);
  return refs
    .map((r) =>
      r.type === 'article'
        ? { ref: r, article: articles.find((a) => a.id === r.id) }
        : { ref: r, video: videos.find((v) => v.id === r.id) },
    )
    .filter((x) => ('article' in x ? !!x.article : !!x.video));
}

/** Files a report that editors review in the dashboard's Reports page. */
export async function reportContent(input: { target: ContentRef; reason: string; details: string }): Promise<void> {
  const { error } = await supabase.from('content_reports').insert({
    target_type: input.target.type,
    target_id: input.target.id,
    reason: input.reason.slice(0, 100),
    details: input.details.slice(0, 2000),
  });
  if (error) throw new Error(error.message);
}
