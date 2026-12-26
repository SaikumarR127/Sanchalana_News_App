import { useCallback, useEffect, useRef, useState } from 'react';

type Result<T> = { key: string | null; data: T | null; error: unknown };

/**
 * Small loader for one-shot data with pull-to-refresh.
 * `key` reloads the data when it changes (for example a route id).
 * `load` gets true on a refresh, to skip cached data.
 */
export function useAsync<T>(load: (fresh: boolean) => Promise<T>, key = '') {
  const loadRef = useRef(load);
  useEffect(() => {
    loadRef.current = load;
  });

  const [result, setResult] = useState<Result<T>>({ key: null, data: null, error: null });
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    let cancelled = false;
    loadRef.current(false).then(
      (data) => !cancelled && setResult({ key, data, error: null }),
      (error) => !cancelled && setResult((r) => ({ key, data: r.data, error })),
    );
    return () => {
      cancelled = true;
    };
  }, [key]);

  const refresh = useCallback(async () => {
    setRefreshing(true);
    try {
      const data = await loadRef.current(true);
      setResult({ key, data, error: null });
    } catch (error) {
      setResult((r) => ({ ...r, error }));
    } finally {
      setRefreshing(false);
    }
  }, [key]);

  return {
    data: result.key === key ? result.data : null,
    loading: result.key !== key,
    refreshing,
    error: result.error,
    refresh,
  };
}
