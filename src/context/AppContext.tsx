import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useColorScheme } from 'react-native';
import { db, type Book, type DbStats } from '../db/database';
import { DARK_COLORS, LIGHT_COLORS, type ThemeColors } from '../theme/tokens';
import {
  DEFAULT_USER_DATA,
  loadUserData,
  makeVerseKey,
  saveUserData,
  type Bookmark,
  type HighlightColor,
  type PersistedUserData,
  type ReadingPosition,
  type UserSettings,
  type VerseNote,
} from '../storage/userStore';
import { syncPrayerReminders } from '../services/notifications';

interface AppContextValue {
  ready: boolean;
  dbError: string | null;
  books: Book[];
  stats: DbStats | null;
  colors: ThemeColors;
  userData: PersistedUserData;
  updateSettings: (patch: Partial<UserSettings>) => void;
  setLastPosition: (pos: ReadingPosition) => void;
  toggleBookmark: (item: Omit<Bookmark, 'id' | 'createdAt'>) => void;
  setHighlight: (bookCode: string, chapter: number, verse: number, color: HighlightColor | null) => void;
  saveNote: (item: Omit<VerseNote, 'id' | 'updatedAt'>) => void;
  deleteNote: (bookCode: string, chapter: number, verse: number) => void;
  togglePrayerRuleItem: (dateKey: string, itemId: string) => void;
  addPrayerRuleItem: (title: string) => void;
  removePrayerRuleItem: (itemId: string) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const systemScheme = useColorScheme();
  const [ready, setReady] = useState(false);
  const [dbError, setDbError] = useState<string | null>(null);
  const [books, setBooks] = useState<Book[]>([]);
  const [stats, setStats] = useState<DbStats | null>(null);
  const [userData, setUserData] = useState<PersistedUserData>(DEFAULT_USER_DATA);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [loadedUser] = await Promise.all([loadUserData(), db.init()]);
        const [loadedBooks, loadedStats] = await Promise.all([db.getBooks(), db.getStats()]);
        if (!active) return;

        // Ensure lastPosition points to a valid book in the loaded DB
        let pos = loadedUser.lastPosition;
        if (loadedBooks.length > 0 && !loadedBooks.some((b) => b.code === pos.bookCode)) {
          // v2 splits the combined Ezra–Nehemiah book; map it by chapter.
          if (
            pos.bookCode === 'EZR_NEH' &&
            loadedBooks.some((b) => b.code === 'EZR') &&
            loadedBooks.some((b) => b.code === 'NEH')
          ) {
            pos =
              pos.chapter >= 11
                ? { bookCode: 'NEH', chapter: pos.chapter - 10 }
                : { bookCode: 'EZR', chapter: pos.chapter };
          } else {
            const fallback = loadedBooks.find((b) => b.name === 'John') ?? loadedBooks[0];
            const chaps = await db.getAvailableChapters(fallback.id);
            pos = { bookCode: fallback.code, chapter: chaps[0] ?? 1 };
          }
        }

        setUserData({ ...loadedUser, lastPosition: pos });
        setBooks(loadedBooks);
        setStats(loadedStats);
        setReady(true);
      } catch (err) {
        if (!active) return;
        setDbError(err instanceof Error ? err.message : String(err));
        setReady(true);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const persist = useCallback((updater: (prev: PersistedUserData) => PersistedUserData) => {
    setUserData((prev) => {
      const next = updater(prev);
      void saveUserData(next);
      return next;
    });
  }, []);

  const updateSettings = useCallback(
    (patch: Partial<UserSettings>) => {
      persist((prev) => {
        const nextSettings = { ...prev.settings, ...patch };
        if (patch.morningReminder || patch.eveningReminder) {
          void syncPrayerReminders(nextSettings.morningReminder, nextSettings.eveningReminder);
        }
        return { ...prev, settings: nextSettings };
      });
    },
    [persist]
  );

  const setLastPosition = useCallback(
    (pos: ReadingPosition) => {
      persist((prev) => ({ ...prev, lastPosition: pos }));
    },
    [persist]
  );

  const toggleBookmark = useCallback(
    (item: Omit<Bookmark, 'id' | 'createdAt'>) => {
      const id = makeVerseKey(item.bookCode, item.chapter, item.verse);
      persist((prev) => {
        const exists = prev.bookmarks.some((b) => b.id === id);
        const bookmarks = exists
          ? prev.bookmarks.filter((b) => b.id !== id)
          : [{ ...item, id, createdAt: Date.now() }, ...prev.bookmarks];
        return { ...prev, bookmarks };
      });
    },
    [persist]
  );

  const setHighlight = useCallback(
    (bookCode: string, chapter: number, verse: number, color: HighlightColor | null) => {
      const id = makeVerseKey(bookCode, chapter, verse);
      persist((prev) => {
        const next = { ...prev.highlights };
        if (color === null) {
          delete next[id];
        } else {
          next[id] = color;
        }
        return { ...prev, highlights: next };
      });
    },
    [persist]
  );

  const saveNote = useCallback(
    (item: Omit<VerseNote, 'id' | 'updatedAt'>) => {
      const id = makeVerseKey(item.bookCode, item.chapter, item.verse);
      const trimmed = item.note.trim();
      persist((prev) => {
        const next = { ...prev.notes };
        if (!trimmed) {
          delete next[id];
        } else {
          next[id] = { ...item, id, note: trimmed, updatedAt: Date.now() };
        }
        return { ...prev, notes: next };
      });
    },
    [persist]
  );

  const deleteNote = useCallback(
    (bookCode: string, chapter: number, verse: number) => {
      const id = makeVerseKey(bookCode, chapter, verse);
      persist((prev) => {
        const next = { ...prev.notes };
        delete next[id];
        return { ...prev, notes: next };
      });
    },
    [persist]
  );

  const togglePrayerRuleItem = useCallback(
    (dateKey: string, itemId: string) => {
      persist((prev) => {
        const current = prev.prayerRuleCompleted[dateKey] ?? [];
        const exists = current.includes(itemId);
        const nextList = exists ? current.filter((x) => x !== itemId) : [...current, itemId];
        return {
          ...prev,
          prayerRuleCompleted: {
            ...prev.prayerRuleCompleted,
            [dateKey]: nextList,
          },
        };
      });
    },
    [persist]
  );

  const addPrayerRuleItem = useCallback(
    (title: string) => {
      const clean = title.trim();
      if (!clean) return;
      persist((prev) => ({
        ...prev,
        prayerRuleItems: [
          ...prev.prayerRuleItems,
          { id: `custom-${Date.now()}`, title: clean },
        ],
      }));
    },
    [persist]
  );

  const removePrayerRuleItem = useCallback(
    (itemId: string) => {
      persist((prev) => ({
        ...prev,
        prayerRuleItems: prev.prayerRuleItems.filter((i) => i.id !== itemId),
      }));
    },
    [persist]
  );

  const colors = useMemo<ThemeColors>(() => {
    const mode = userData.settings.themeMode;
    if (mode === 'dark') return DARK_COLORS;
    if (mode === 'light') return LIGHT_COLORS;
    return systemScheme === 'dark' ? DARK_COLORS : LIGHT_COLORS;
  }, [userData.settings.themeMode, systemScheme]);

  const value = useMemo<AppContextValue>(
    () => ({
      ready,
      dbError,
      books,
      stats,
      colors,
      userData,
      updateSettings,
      setLastPosition,
      toggleBookmark,
      setHighlight,
      saveNote,
      deleteNote,
      togglePrayerRuleItem,
      addPrayerRuleItem,
      removePrayerRuleItem,
    }),
    [
      ready,
      dbError,
      books,
      stats,
      colors,
      userData,
      updateSettings,
      setLastPosition,
      toggleBookmark,
      setHighlight,
      saveNote,
      deleteNote,
      togglePrayerRuleItem,
      addPrayerRuleItem,
      removePrayerRuleItem,
    ]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}
