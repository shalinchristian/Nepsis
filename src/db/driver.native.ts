import * as SQLite from 'expo-sqlite';
import { Asset } from 'expo-asset';
import * as FileSystem from 'expo-file-system/legacy';
import type {
  Book,
  Commentary,
  DbStats,
  FixedFeast,
  NepsisDatabase,
  Prayer,
  PrayerCategory,
  Saint,
  SearchHit,
  Verse,
  VerseOfDay,
} from './types';

// eslint-disable-next-line @typescript-eslint/no-var-requires
const DB_ASSET = require('../../assets/db/nepsis.db');
const DB_NAME = 'nepsis.db';

let dbInstance: SQLite.SQLiteDatabase | null = null;
let initPromise: Promise<void> | null = null;

async function ensureDb(): Promise<SQLite.SQLiteDatabase> {
  if (dbInstance) return dbInstance;
  if (!initPromise) {
    initPromise = (async () => {
      const sqliteDir = `${FileSystem.documentDirectory}SQLite`;
      const targetPath = `${sqliteDir}/${DB_NAME}`;

      const dirInfo = await FileSystem.getInfoAsync(sqliteDir);
      if (!dirInfo.exists) {
        await FileSystem.makeDirectoryAsync(sqliteDir, { intermediates: true });
      }

      const fileInfo = await FileSystem.getInfoAsync(targetPath);
      if (!fileInfo.exists) {
        const asset = Asset.fromModule(DB_ASSET);
        await asset.downloadAsync();
        if (!asset.localUri) {
          throw new Error('Failed to resolve bundled nepsis.db asset');
        }
        await FileSystem.copyAsync({
          from: asset.localUri,
          to: targetPath,
        });
      }

      dbInstance = await SQLite.openDatabaseAsync(DB_NAME, { useNewConnection: false });
    })();
  }
  await initPromise;
  if (!dbInstance) {
    throw new Error('Database failed to initialize');
  }
  return dbInstance;
}

function sanitizeFtsQuery(raw: string): string {
  const tokens = raw
    .trim()
    .split(/\s+/)
    .map((t) => t.replace(/[^a-zA-Z0-9']/g, ''))
    .filter(Boolean);
  if (tokens.length === 0) return '';
  return tokens.map((t) => `"${t}"*`).join(' AND ');
}

export const db: NepsisDatabase = {
  async init() {
    await ensureDb();
  },

  async getBooks() {
    const conn = await ensureDb();
    return conn.getAllAsync<Book>(
      'SELECT id, testament, name, abbr, ord, chapters FROM books ORDER BY ord ASC'
    );
  },

  async getAvailableChapters(bookId: number) {
    const conn = await ensureDb();
    const rows = await conn.getAllAsync<{ chapter: number }>(
      'SELECT DISTINCT chapter FROM verses WHERE book_id = ? ORDER BY chapter ASC',
      [bookId]
    );
    return rows.map((r) => r.chapter);
  },

  async getChapterVerses(bookId: number, chapter: number) {
    const conn = await ensureDb();
    return conn.getAllAsync<Verse>(
      'SELECT book_id, chapter, verse, text FROM verses WHERE book_id = ? AND chapter = ? ORDER BY verse ASC',
      [bookId, chapter]
    );
  },

  async getCommentaryForVerse(bookId: number, chapter: number, verse: number) {
    const conn = await ensureDb();
    return conn.getAllAsync<Commentary>(
      `SELECT id, book_id, chapter, verse_start, verse_end, father, work, text
       FROM commentary
       WHERE book_id = ? AND chapter = ? AND verse_start <= ? AND verse_end >= ?
       ORDER BY id ASC`,
      [bookId, chapter, verse, verse]
    );
  },

  async getChapterCommentaryVerses(bookId: number, chapter: number) {
    const conn = await ensureDb();
    const rows = await conn.getAllAsync<{ verse_start: number; verse_end: number }>(
      'SELECT verse_start, verse_end FROM commentary WHERE book_id = ? AND chapter = ?',
      [bookId, chapter]
    );
    const set = new Set<number>();
    for (const r of rows) {
      for (let v = r.verse_start; v <= r.verse_end; v++) {
        set.add(v);
      }
    }
    return Array.from(set);
  },

  async searchVerses(query: string, limit = 50) {
    const conn = await ensureDb();
    const ftsQuery = sanitizeFtsQuery(query);
    if (!ftsQuery) return [];
    try {
      return await conn.getAllAsync<SearchHit>(
        `SELECT v.book_id, b.name AS book_name, b.abbr AS book_abbr, v.chapter, v.verse, v.text
         FROM verses_fts f
         JOIN verses v ON v.rowid = f.rowid
         JOIN books b ON b.id = v.book_id
         WHERE verses_fts MATCH ?
         LIMIT ?`,
        [ftsQuery, limit]
      );
    } catch {
      const like = `%${query.trim()}%`;
      return conn.getAllAsync<SearchHit>(
        `SELECT v.book_id, b.name AS book_name, b.abbr AS book_abbr, v.chapter, v.verse, v.text
         FROM verses v
         JOIN books b ON b.id = v.book_id
         WHERE v.text LIKE ?
         ORDER BY b.ord ASC, v.chapter ASC, v.verse ASC
         LIMIT ?`,
        [like, limit]
      );
    }
  },

  async getVerseOfTheDay(seed: number) {
    const conn = await ensureDb();
    const countRow = await conn.getFirstAsync<{ c: number }>('SELECT COUNT(*) AS c FROM verses');
    const total = countRow?.c ?? 0;
    if (total === 0) return null;
    const offset = Math.abs(seed) % total;
    const row = await conn.getFirstAsync<VerseOfDay>(
      `SELECT v.book_id, b.name AS book_name, v.chapter, v.verse, v.text
       FROM verses v
       JOIN books b ON b.id = v.book_id
       LIMIT 1 OFFSET ?`,
      [offset]
    );
    return row ?? null;
  },

  async getPrayersByCategory(category: PrayerCategory) {
    const conn = await ensureDb();
    return conn.getAllAsync<Prayer>(
      'SELECT id, category, ord, title, text, source FROM prayers WHERE category = ? ORDER BY ord ASC',
      [category]
    );
  },

  async getPrayerById(id: number) {
    const conn = await ensureDb();
    const row = await conn.getFirstAsync<Prayer>(
      'SELECT id, category, ord, title, text, source FROM prayers WHERE id = ?',
      [id]
    );
    return row ?? null;
  },

  async getFixedFeasts(month: number, day: number) {
    const conn = await ensureDb();
    return conn.getAllAsync<FixedFeast>(
      'SELECT month, day, name, rank FROM fixed_feasts WHERE month = ? AND day = ?',
      [month, day]
    );
  },

  async getFixedFeastsForMonth(month: number) {
    const conn = await ensureDb();
    return conn.getAllAsync<FixedFeast>(
      'SELECT month, day, name, rank FROM fixed_feasts WHERE month = ? ORDER BY day ASC',
      [month]
    );
  },

  async getSaints(month: number, day: number) {
    const conn = await ensureDb();
    return conn.getAllAsync<Saint>(
      'SELECT month, day, name FROM saints WHERE month = ? AND day = ?',
      [month, day]
    );
  },

  async getStats() {
    const conn = await ensureDb();
    const [books, verses, commentaries, prayers, feasts, saints] = await Promise.all([
      conn.getFirstAsync<{ c: number }>('SELECT COUNT(*) AS c FROM books'),
      conn.getFirstAsync<{ c: number }>('SELECT COUNT(*) AS c FROM verses'),
      conn.getFirstAsync<{ c: number }>('SELECT COUNT(*) AS c FROM commentary'),
      conn.getFirstAsync<{ c: number }>('SELECT COUNT(*) AS c FROM prayers'),
      conn.getFirstAsync<{ c: number }>('SELECT COUNT(*) AS c FROM fixed_feasts'),
      conn.getFirstAsync<{ c: number }>('SELECT COUNT(*) AS c FROM saints'),
    ]);
    return {
      books: books?.c ?? 0,
      verses: verses?.c ?? 0,
      commentaries: commentaries?.c ?? 0,
      prayers: prayers?.c ?? 0,
      feasts: feasts?.c ?? 0,
      saints: saints?.c ?? 0,
    };
  },
};
