import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef } from 'react';
import type { ReactNode } from 'react';

import type { ContentRef } from '@/data/types';
import type { Language } from '@/i18n/strings';

export type ThemeMode = 'system' | 'dark' | 'light';
export type TextScale = 0 | 1 | 2 | 3;

export type SavedEntry = ContentRef & { savedAt: string };

type PersistedState = {
  language: Language;
  /** False until the user picks a language on first launch. */
  languageChosen: boolean;
  themeMode: ThemeMode;
  textScale: TextScale;
  alertsEnabled: boolean;
  saved: SavedEntry[];
  liked: string[];
  readNotifications: string[];
};

type State = PersistedState & { hydrated: boolean };

const STORAGE_KEY = 'sanchalana.app-state.v1';

const initial: State = {
  hydrated: false,
  language: 'kn',
  languageChosen: false,
  themeMode: 'dark',
  textScale: 1,
  alertsEnabled: false,
  saved: [],
  liked: [],
  readNotifications: [],
};

type Action =
  | { type: 'hydrate'; state: Partial<PersistedState> }
  | { type: 'set'; patch: Partial<PersistedState> }
  | { type: 'toggleSaved'; ref: ContentRef }
  | { type: 'toggleLiked'; id: string }
  | { type: 'markRead'; ids: string[] }
  | { type: 'reset' };

const sameRef = (a: ContentRef, b: ContentRef) => a.type === b.type && a.id === b.id;

function reducer(state: State, action: Action): State {
  switch (action.type) {
    case 'hydrate':
      return { ...state, ...action.state, hydrated: true };
    case 'set':
      return { ...state, ...action.patch };
    case 'toggleSaved': {
      const exists = state.saved.some((s) => sameRef(s, action.ref));
      return {
        ...state,
        saved: exists
          ? state.saved.filter((s) => !sameRef(s, action.ref))
          : [{ ...action.ref, savedAt: new Date().toISOString() }, ...state.saved],
      };
    }
    case 'toggleLiked':
      return {
        ...state,
        liked: state.liked.includes(action.id)
          ? state.liked.filter((x) => x !== action.id)
          : [...state.liked, action.id],
      };
    case 'markRead':
      return {
        ...state,
        readNotifications: [...new Set([...state.readNotifications, ...action.ids])],
      };
    case 'reset':
      return { ...initial, hydrated: true };
  }
}

type Ctx = State & {
  set: (patch: Partial<PersistedState>) => void;
  toggleSaved: (ref: ContentRef) => void;
  isSaved: (ref: ContentRef) => boolean;
  toggleLiked: (id: string) => void;
  markRead: (ids: string[]) => void;
  clearLocalData: () => Promise<void>;
};

const AppStateContext = createContext<Ctx | null>(null);

export function AppStateProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, initial);
  const skipFirstSave = useRef(true);

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => dispatch({ type: 'hydrate', state: raw ? JSON.parse(raw) : {} }))
      .catch(() => dispatch({ type: 'hydrate', state: {} }));
  }, []);

  useEffect(() => {
    if (!state.hydrated) return;
    if (skipFirstSave.current) {
      skipFirstSave.current = false;
      return;
    }
    const { hydrated: _h, ...persisted } = state;
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(persisted)).catch(() => {});
  }, [state]);

  const set = useCallback((patch: Partial<PersistedState>) => dispatch({ type: 'set', patch }), []);
  const toggleSaved = useCallback((ref: ContentRef) => dispatch({ type: 'toggleSaved', ref }), []);
  const toggleLiked = useCallback((id: string) => dispatch({ type: 'toggleLiked', id }), []);
  const markRead = useCallback((ids: string[]) => dispatch({ type: 'markRead', ids }), []);
  const clearLocalData = useCallback(async () => {
    await AsyncStorage.removeItem(STORAGE_KEY);
    dispatch({ type: 'reset' });
  }, []);

  const value = useMemo<Ctx>(
    () => ({
      ...state,
      set,
      toggleSaved,
      isSaved: (ref) => state.saved.some((s) => sameRef(s, ref)),
      toggleLiked,
      markRead,
      clearLocalData,
    }),
    [state, set, toggleSaved, toggleLiked, markRead, clearLocalData],
  );

  return <AppStateContext.Provider value={value}>{children}</AppStateContext.Provider>;
}

export function useAppState() {
  const ctx = useContext(AppStateContext);
  if (!ctx) throw new Error('useAppState must be used inside AppStateProvider');
  return ctx;
}
