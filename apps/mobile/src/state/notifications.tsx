import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';

import { getNotifications } from '@/data/api';
import type { NotificationItem } from '@/data/types';

import { useAppState } from './app-state';

type Ctx = {
  items: NotificationItem[];
  loading: boolean;
  unreadCount: number;
  isRead: (id: string) => boolean;
  refresh: () => Promise<void>;
};

const NotificationsContext = createContext<Ctx | null>(null);

export function NotificationsProvider({ children }: { children: ReactNode }) {
  const { readNotifications } = useAppState();
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    getNotifications()
      .then((list) => !cancelled && setItems(list))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, []);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      setItems(await getNotifications());
    } finally {
      setLoading(false);
    }
  }, []);

  const value = useMemo<Ctx>(() => {
    const read = new Set(readNotifications);
    return {
      items,
      loading,
      unreadCount: items.filter((n) => !read.has(n.id)).length,
      isRead: (id) => read.has(id),
      refresh,
    };
  }, [items, loading, readNotifications, refresh]);

  return <NotificationsContext.Provider value={value}>{children}</NotificationsContext.Provider>;
}

export function useNotifications() {
  const ctx = useContext(NotificationsContext);
  if (!ctx) throw new Error('useNotifications must be used inside NotificationsProvider');
  return ctx;
}
