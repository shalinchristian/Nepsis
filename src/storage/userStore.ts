import AsyncStorage from '@react-native-async-storage/async-storage';
import type { CalendarStyle } from '../calendar/orthodoxCalendar';
import type { ThemeMode } from '../theme/tokens';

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
  bookId: number;
  chapter: number;
}

export interface Bookmark {
  id: string; // "bookId:chapter:verse"
  bookId: number;
  bookName: string;
  chapter: number;
  verse: number;
  text: string;
  createdAt: number;
}

export interface VerseNote {
  id: string; // "bookId:chapter:verse"
  bookId: number;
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

const STORAGE_KEY = '@nepsis/user_data_v1';

export const DEFAULT_USER_DATA: PersistedUserData = {
  settings: {
    themeMode: 'system',
    calendarStyle: 'revised_julian',
    fontSize: 20,
    morningReminder: { enabled: false, hour: 7, minute: 0 },
    eveningReminder: { enabled: false, hour: 21, minute: 0 },
  },
  lastPosition: { bookId: 43, chapter: 1 }, // Gospel of John, Chapter 1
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

export function makeVerseKey(bookId: number, chapter: number, verse: number): string {
  return `${bookId}:${chapter}:${verse}`;
}

export async function loadUserData(): Promise<PersistedUserData> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_USER_DATA;
    const parsed = JSON.parse(raw) as Partial<PersistedUserData>;
    return {
      ...DEFAULT_USER_DATA,
      ...parsed,
      settings: {
        ...DEFAULT_USER_DATA.settings,
        ...(parsed.settings ?? {}),
      },
      lastPosition: {
        ...DEFAULT_USER_DATA.lastPosition,
        ...(parsed.lastPosition ?? {}),
      },
    };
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
