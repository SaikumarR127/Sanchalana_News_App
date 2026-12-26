// Admin-side content shapes, mapped from the Supabase tables in
// supabase/migrations/0001_schema.sql (lib/store.tsx does the mapping).
// The mobile app only ever sees published, visible rows.

export type Role = 'admin' | 'editor' | 'reporter';

export type CategoryId = 'politics' | 'state' | 'national' | 'sports' | 'cinema' | 'business' | 'crime';

export type Category = {
  id: CategoryId;
  nameEn: string;
  nameKn: string;
  order: number;
  visible: boolean;
};

export type ArticleStatus = 'draft' | 'review' | 'published' | 'archived';

export type Article = {
  id: string;
  slug: string;
  title: string;
  summary: string;
  body: string[];
  categoryId: CategoryId;
  author: string;
  authorId: string | null;
  coverUrl: string | null;
  sourceUrl: string | null;
  origin: 'website_sync' | 'manual';
  status: ArticleStatus;
  isBreaking: boolean;
  breakingExpiresAt: string | null;
  relatedVideoIds: string[];
  createdAt: string;
  updatedAt: string;
  publishedAt: string | null;
};

export type VideoKind = 'video' | 'short';

export type Video = {
  id: string;
  youtubeId: string;
  kind: VideoKind;
  title: string;
  categoryId: CategoryId | null;
  featured: boolean;
  hidden: boolean;
  origin: 'youtube_sync' | 'manual';
  publishedAt: string | null;
  addedAt: string;
};

/** Recorded and sent by a reader; the file is in Google Drive under the same ID. */
export type ViewerVideo = {
  id: string;
  title: string;
  poster: string;
  status: 'pending' | 'approved';
  /** Email of the sender; empty once they delete their account. */
  sender: string;
  /** What the sender typed in the KYC form, or null for videos from before 0005_viewer_kyc.sql and deleted accounts. */
  kyc: { name: string; phone: string; idType: 'aadhaar' | 'pan'; idLast4: string } | null;
  createdAt: string;
  publishedAt: string | null;
};

/** A reader who asked to send videos (supabase/migrations/0006_kyc_approval.sql). */
export type KycRequest = {
  userId: string;
  email: string;
  name: string;
  phone: string;
  /** YYYY-MM-DD; null for requests from before the form asked for it. */
  dob: string | null;
  idType: 'aadhaar' | 'pan';
  /** The full PAN, or only the last 4 digits of an Aadhaar number. */
  idNumber: string;
  status: 'pending' | 'approved' | 'rejected';
  createdAt: string;
};

export type HomeSectionKey = 'breaking' | 'latest_videos' | 'shorts' | 'categories' | 'articles' | 'viewer_videos';

export type HomeSection = { key: HomeSectionKey; enabled: boolean };

export type ContentRef = { type: 'article' | 'video' | 'short'; id: string };

export type PushStatus = 'draft' | 'scheduled' | 'sent' | 'cancelled';

export type PushNotification = {
  id: string;
  title: string;
  body: string;
  target: ContentRef | null;
  audience: 'all_opted_in';
  status: PushStatus;
  auto: boolean; // sent automatically for a breaking item
  scheduledAt: string | null;
  sentAt: string | null;
  createdBy: string;
  createdAt: string;
};

export type ReportStatus = 'open' | 'resolved' | 'dismissed';

export type ContentReport = {
  id: string;
  target: ContentRef;
  reason: string;
  details: string;
  status: ReportStatus;
  resolutionNote: string;
  createdAt: string;
  handledBy: string | null;
};

export type User = {
  id: string;
  name: string;
  email: string;
  role: Role;
  active: boolean;
  invitedAt: string;
  /** Invited but has not created an account yet. */
  pending: boolean;
};

export type AuditEntry = {
  id: string;
  at: string;
  actorId: string;
  actorName: string;
  action: string;
  entity: string;
  detail: string;
};

export type Settings = {
  privacyPolicyUrl: string;
  termsUrl: string;
  minAppVersion: string;
  autoPushBreaking: boolean;
  breakingDefaultHours: number;
  syncedArticlesStatus: 'draft' | 'published';
  websiteFeedUrl: string;
  youtubeChannelUrl: string;
};

export type Db = {
  articles: Article[];
  videos: Video[];
  viewerVideos: ViewerVideo[];
  kycRequests: KycRequest[];
  categories: Category[];
  homeSections: HomeSection[];
  notifications: PushNotification[];
  reports: ContentReport[];
  users: User[];
  audit: AuditEntry[];
  settings: Settings;
  /** YouTube auto-import status (supabase/migrations/0003); null until that SQL has run. */
  youtubeSync: { checkedAt: string | null; added: number; error: string } | null;
};
