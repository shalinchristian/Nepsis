import AsyncStorage from '@react-native-async-storage/async-storage';
import type { CalendarStyle } from '../calendar/orthodoxCalendar';
import type { ThemeMode } from '../theme/tokens';
import { JOHN_CODE } from '../db/bookCodes';

/**
 * Personal data lives in AsyncStorage, completely separate from the bundled
 * content database (nepsis.db). Replacing or updating the content DB never
 * touches bookmarks, highlights, notes, the prayer rule, or settings.
 *
 * Verses are keyed by stable book code (e.g. "JHN:1:1"), not numeric book id.
 */

export type HighlightColor = 'gold' | 'burgundy' | 'sage';

export interface ReminderTime {
  enabled: boolean;
  hour: number;   // 0–23
  minute: number; // 0–59
}

export interface UserSettings {
  themeMode: ThemeMode;
  calendarStyle: CalendarStyle;
  fontSize: number; // 16–26
  morningReminder: ReminderTime;
  eveningReminder: ReminderTime;
}

export interface ReadingPosition {
  bookCode: string;
  chapter: number;
}

export interface Bookmark {
  id: string; // "bookCode:chapter:verse"
  bookCode: string;
  bookName: string;
  chapter: number;
  verse: number;
  text: string;
  createdAt: number;
}

export interface VerseNote {
  id: string; // "bookCode:chapter:verse"
  bookCode: string;
  bookName: string;
  chapter: number;
  verse: number;
  note: string;
  updatedAt: number;
}

export interface PrayerRuleItem {
  id: string;
  title: string;
}

export interface PersistedUserData {
  settings: UserSettings;
  lastPosition: ReadingPosition;
  bookmarks: Bookmark[];
  highlights: Record<string, HighlightColor>;
  notes: Record<string, VerseNote>;
  prayerRuleItems: PrayerRuleItem[];
  prayerRuleCompleted: Record<string, string[]>; // dateKey "YYYY-MM-DD" -> item IDs
}

const STORAGE_KEY = '@nepsis/user_data_v2';
const LEGACY_STORAGE_KEY = '@nepsis/user_data_v1';

export const DEFAULT_USER_DATA: PersistedUserData = {
  settings: {
    themeMode: 'system',
    calendarStyle: 'revised_julian',
    fontSize: 20,
    morningReminder: { enabled: false, hour: 7, minute: 0 },
    eveningReminder: { enabled: false, hour: 21, minute: 0 },
  },
  lastPosition: { bookCode: JOHN_CODE, chapter: 1 }, // Gospel of John, Chapter 1
  bookmarks: [],
  highlights: {},
  notes: {},
  prayerRuleItems: [
    { id: 'morning-prayers', title: 'Morning Prayers (Trisagion & Optina)' },
    { id: 'scripture-reading', title: 'Daily Scripture Reading' },
    { id: 'jesus-prayer', title: 'Jesus Prayer (50 repetitions)' },
    { id: 'evening-prayers', title: 'Evening Prayers before sleep' },
  ],
  prayerRuleCompleted: {},
};

export function makeVerseKey(bookCode: string, chapter: number, verse: number): string {
  return `${bookCode}:${chapter}:${verse}`;
}

/** Book ids used by the earlier stub database and the v1 content database. */
const LEGACY_ID_TO_CODE: Record<number, string> = {
  // stub database ids
  1: 'GEN', 19: 'PSA', 40: 'MAT', 43: 'JHN', 45: 'ROM', 46: '1CO',
};

function normalize(parsed: Partial<PersistedUserData> & Record<string, unknown>): PersistedUserData {
  const data: PersistedUserData = {
    ...DEFAULT_USER_DATA,
    ...(parsed as Partial<PersistedUserData>),
    settings: { ...DEFAULT_USER_DATA.settings, ...(parsed.settings ?? {}) },
    lastPosition: { ...DEFAULT_USER_DATA.lastPosition, ...(parsed.lastPosition ?? {}) },
  };
  // Older saved positions used a numeric bookId. Map the stub ids; otherwise start at John.
  const pos = data.lastPosition as ReadingPosition & { bookId?: number };
  if (!pos.bookCode) {
    const code = pos.bookId != null ? LEGACY_ID_TO_CODE[pos.bookId] : undefined;
    data.lastPosition = code ? { bookCode: code, chapter: pos.chapter ?? 1 } : DEFAULT_USER_DATA.lastPosition;
  }
  return data;
}

export async function loadUserData(): Promise<PersistedUserData> {
  try {
    const raw = (await AsyncStorage.getItem(STORAGE_KEY)) ?? (await AsyncStorage.getItem(LEGACY_STORAGE_KEY));
    if (!raw) return DEFAULT_USER_DATA;
    return normalize(JSON.parse(raw));
  } catch {
    return DEFAULT_USER_DATA;
  }
}

export async function saveUserData(data: PersistedUserData): Promise<void> {
  try {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors gracefully
  }
}
