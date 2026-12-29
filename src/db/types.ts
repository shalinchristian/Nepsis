export type Testament = 'OT' | 'NT';
export type PrayerCategory = 'morning' | 'evening' | 'meals' | 'general' | 'communion';
export type FeastRank = 'great' | 'major' | 'minor';

export interface Book {
  id: number;
  testament: Testament;
  name: string;
  abbr: string;
  ord: number;
  chapters: number;
}

export interface Verse {
  book_id: number;
  chapter: number;
  verse: number;
  text: string;
}

export interface Commentary {
  id: number;
  book_id: number;
  chapter: number;
  verse_start: number;
  verse_end: number;
  father: string;
  work: string;
  text: string;
}

export interface Prayer {
  id: number;
  category: PrayerCategory;
  ord: number;
  title: string;
  text: string;
  source: string;
}

export interface FixedFeast {
  month: number;
  day: number;
  name: string;
  rank: FeastRank;
}

export interface Saint {
  month: number;
  day: number;
  name: string;
}

export interface SearchHit {
  book_id: number;
  book_name: string;
  book_abbr: string;
  chapter: number;
  verse: number;
  text: string;
}

export interface VerseOfDay {
  book_id: number;
  book_name: string;
  chapter: number;
  verse: number;
  text: string;
}

export interface DbStats {
  books: number;
  verses: number;
  commentaries: number;
  prayers: number;
  feasts: number;
  saints: number;
}

export interface NepsisDatabase {
  init(): Promise<void>;
  getBooks(): Promise<Book[]>;
  getAvailableChapters(bookId: number): Promise<number[]>;
  getChapterVerses(bookId: number, chapter: number): Promise<Verse[]>;
  getCommentaryForVerse(bookId: number, chapter: number, verse: number): Promise<Commentary[]>;
  getChapterCommentaryVerses(bookId: number, chapter: number): Promise<number[]>;
  searchVerses(query: string, limit?: number): Promise<SearchHit[]>;
  getVerseOfTheDay(seed: number): Promise<VerseOfDay | null>;
  getPrayersByCategory(category: PrayerCategory): Promise<Prayer[]>;
  getPrayerById(id: number): Promise<Prayer | null>;
  getFixedFeasts(month: number, day: number): Promise<FixedFeast[]>;
  getFixedFeastsForMonth(month: number): Promise<FixedFeast[]>;
  getSaints(month: number, day: number): Promise<Saint[]>;
  getStats(): Promise<DbStats>;
}
