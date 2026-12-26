import type { Article, Role } from './types';

// What each role may do, for showing and hiding controls. The database enforces
// the same rules with row level security (supabase/migrations/0001_schema.sql).
const RULES = {
  'articles.create': ['admin', 'editor', 'reporter'],
  'articles.publish': ['admin', 'editor'],
  'articles.breaking': ['admin', 'editor'],
  'articles.delete': ['admin'],
  'videos.manage': ['admin', 'editor'],
  'kyc.review': ['admin'],
  'layout.manage': ['admin', 'editor'],
  'notifications.send': ['admin', 'editor'],
  'reports.manage': ['admin', 'editor'],
  'users.manage': ['admin'],
  'audit.view': ['admin'],
  'settings.manage': ['admin'],
} as const satisfies Record<string, readonly Role[]>;

export type Permission = keyof typeof RULES;

export function can(role: Role | undefined, permission: Permission) {
  return !!role && (RULES[permission] as readonly Role[]).includes(role);
}

/** Reporters may edit only their own drafts and stories waiting for review. */
export function canEditArticle(role: Role | undefined, userId: string | undefined, a: Article) {
  if (!role) return false;
  if (role === 'admin' || role === 'editor') return true;
  return !!userId && a.authorId === userId && (a.status === 'draft' || a.status === 'review');
}

// Role names and descriptions are translated in lib/i18n.tsx (role_*, roleHelp_*).
