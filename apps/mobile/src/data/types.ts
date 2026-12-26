// These shapes mirror the planned Supabase tables, so the sample data layer
// in api.ts can later be swapped for Supabase queries without touching screens.

export type CategoryId =
  | 'all'
  | 'politics'
  | 'state'
  | 'national'
  | 'sports'
  | 'cinema'
  | 'business'
  | 'crime';

export type Category = {
  id: CategoryId;
  nameEn: string;
  nameKn: string;
};

export type Article = {
  id: string;
  slug: string;
  title: string;
  summary: string;
  body: string[]; // paragraphs
  categoryId: Exclude<CategoryId, 'all'>;
  author: string;
  publisher: string;
  publishedAt: string; // ISO
  updatedAt: string | null;
  coverUrl: string | null;
  sourceUrl: string;
  isBreaking: boolean;
  breakingExpiresAt: string | null;
  relatedVideoIds: string[];
};

export type VideoKind = 'video' | 'short';

export type Video = {
  id: string;
  youtubeId: string;
  kind: VideoKind;
  title: string;
  publishedAt: string | null;
  categoryId: Exclude<CategoryId, 'all'> | null;
  featured: boolean;
  likes: number;
};

/** Recorded by a reader and accepted by an editor. */
export type ViewerVideo = { id: string; title: string; poster: string; publishedAt: string };

export type BreakingItem = {
  id: string;
  title: string;
  imageUrl: string | null;
  createdAt: string;
  expiresAt: string;
  target: ContentRef;
};

export type ContentRef = { type: 'article' | 'video' | 'short'; id: string };

export type NotificationItem = {
  id: string;
  kind: 'breaking' | 'video' | 'article';
  title: string;
  createdAt: string;
  target: ContentRef;
};

/** Home sections, ordered from the admin dashboard. */
export type HomeSectionKey = 'breaking' | 'latest_videos' | 'categories' | 'articles' | 'shorts' | 'viewer_videos';

export type AppConfig = {
  homeSections: HomeSectionKey[];
  privacyPolicyUrl: string | null;
  termsUrl: string | null;
  minAppVersion: string;
  youtubeChannelUrl: string;
};

export type Page<T> = { items: T[]; nextCursor: number | null };
