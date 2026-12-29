import initSqlJs, { type Database } from 'sql.js';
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

let sqlDb: Database | null = null;
let initPromise: Promise<void> | null = null;

async function ensureDb(): Promise<Database> {
  if (sqlDb) return sqlDb;
  if (!initPromise) {
    initPromise = (async () => {
      const SQL = await initSqlJs({
        locateFile: () => '/sql-wasm.wasm',
      });
      const resp = await fetch('/nepsis.db');
      if (!resp.ok) {
        throw new Error(`Failed to load /nepsis.db (HTTP ${resp.status})`);
      }
      const buf = await resp.arrayBuffer();
      sqlDb = new SQL.Database(new Uint8Array(buf));
    })();
  }
  await initPromise;
  if (!sqlDb) throw new Error('Web SQLite database failed to initialize');
  return sqlDb;
}

function queryAll<T>(conn: Database, sql: string, params: (string | number)[] = []): T[] {
  const stmt = conn.prepare(sql);
  try {
    if (params.length > 0) {
      stmt.bind(params);
    }
    const rows: T[] = [];
    while (stmt.step()) {
      rows.push(stmt.getAsObject() as unknown as T);
    }
    return rows;
  } finally {
    stmt.free();
  }
}

function queryFirst<T>(conn: Database, sql: string, params: (string | number)[] = []): T | null {
  const rows = queryAll<T>(conn, sql, params);
  return rows.length > 0 ? rows[0] : null;
}

export const db: NepsisDatabase = {
  async init() {
    await ensureDb();
  },

  async getBooks() {
    const conn = await ensureDb();
    return queryAll<Book>(
      conn,
      'SELECT id, testament, name, abbr, ord, chapters FROM books ORDER BY ord ASC'
    );
  },

  async getAvailableChapters(bookId: number) {
    const conn = await ensureDb();
    const rows = queryAll<{ chapter: number }>(
      conn,
      'SELECT DISTINCT chapter FROM verses WHERE book_id = ? ORDER BY chapter ASC',
      [bookId]
    );
    return rows.map((r) => Number(r.chapter));
  },

  async getChapterVerses(bookId: number, chapter: number) {
    const conn = await ensureDb();
    return queryAll<Verse>(
      conn,
      'SELECT book_id, chapter, verse, text FROM verses WHERE book_id = ? AND chapter = ? ORDER BY verse ASC',
      [bookId, chapter]
    );
  },

  async getCommentaryForVerse(bookId: number, chapter: number, verse: number) {
    const conn = await ensureDb();
    return queryAll<Commentary>(
      conn,
      `SELECT id, book_id, chapter, verse_start, verse_end, father, work, text
       FROM commentary
       WHERE book_id = ? AND chapter = ? AND verse_start <= ? AND verse_end >= ?
       ORDER BY id ASC`,
      [bookId, chapter, verse, verse]
    );
  },

  async getChapterCommentaryVerses(bookId: number, chapter: number) {
    const conn = await ensureDb();
    const rows = queryAll<{ verse_start: number; verse_end: number }>(
      conn,
      'SELECT verse_start, verse_end FROM commentary WHERE book_id = ? AND chapter = ?',
      [bookId, chapter]
    );
    const set = new Set<number>();
    for (const r of rows) {
      for (let v = Number(r.verse_start); v <= Number(r.verse_end); v++) {
        set.add(v);
      }
    }
    return Array.from(set);
  },

  async searchVerses(query: string, limit = 50) {
    const conn = await ensureDb();
    const tokens = query
      .trim()
      .split(/\s+/)
      .map((t) => t.replace(/[^a-zA-Z0-9']/g, ''))
      .filter(Boolean);
    if (tokens.length === 0) return [];

    // Try FTS5 first if compiled into sql.js, otherwise fall back to multi-token LIKE
    try {
      const ftsQuery = tokens.map((t) => `"${t}"*`).join(' AND ');
      return queryAll<SearchHit>(
        conn,
        `SELECT v.book_id, b.name AS book_name, b.abbr AS book_abbr, v.chapter, v.verse, v.text
         FROM verses_fts f
         JOIN verses v ON v.rowid = f.rowid
         JOIN books b ON b.id = v.book_id
         WHERE verses_fts MATCH ?
         LIMIT ?`,
        [ftsQuery, limit]
      );
    } catch {
      const whereClause = tokens.map(() => 'v.text LIKE ?').join(' AND ');
      const params: (string | number)[] = [...tokens.map((t) => `%${t}%`), limit];
      return queryAll<SearchHit>(
        conn,
        `SELECT v.book_id, b.name AS book_name, b.abbr AS book_abbr, v.chapter, v.verse, v.text
         FROM verses v
         JOIN books b ON b.id = v.book_id
         WHERE ${whereClause}
         ORDER BY b.ord ASC, v.chapter ASC, v.verse ASC
         LIMIT ?`,
        params
      );
    }
  },

  async getVerseOfTheDay(seed: number) {
    const conn = await ensureDb();
    const countRow = queryFirst<{ c: number }>(conn, 'SELECT COUNT(*) AS c FROM verses');
    const total = Number(countRow?.c ?? 0);
    if (total === 0) return null;
    const offset = Math.abs(seed) % total;
    return queryFirst<VerseOfDay>(
      conn,
      `SELECT v.book_id, b.name AS book_name, v.chapter, v.verse, v.text
       FROM verses v
       JOIN books b ON b.id = v.book_id
       LIMIT 1 OFFSET ?`,
      [offset]
    );
  },

  async getPrayersByCategory(category: PrayerCategory) {
    const conn = await ensureDb();
    return queryAll<Prayer>(
      conn,
      'SELECT id, category, ord, title, text, source FROM prayers WHERE category = ? ORDER BY ord ASC',
      [category]
    );
  },

  async getPrayerById(id: number) {
    const conn = await ensureDb();
    return queryFirst<Prayer>(
      conn,
      'SELECT id, category, ord, title, text, source FROM prayers WHERE id = ?',
      [id]
    );
  },

  async getFixedFeasts(month: number, day: number) {
    const conn = await ensureDb();
    return queryAll<FixedFeast>(
      conn,
      'SELECT month, day, name, rank FROM fixed_feasts WHERE month = ? AND day = ?',
      [month, day]
    );
  },

  async getFixedFeastsForMonth(month: number) {
    const conn = await ensureDb();
    return queryAll<FixedFeast>(
      conn,
      'SELECT month, day, name, rank FROM fixed_feasts WHERE month = ? ORDER BY day ASC',
      [month]
    );
  },

  async getSaints(month: number, day: number) {
    const conn = await ensureDb();
    return queryAll<Saint>(
      conn,
      'SELECT month, day, name FROM saints WHERE month = ? AND day = ?',
      [month, day]
    );
  },

  async getStats(): Promise<DbStats> {
    const conn = await ensureDb();
    return {
      books: Number(queryFirst<{ c: number }>(conn, 'SELECT COUNT(*) AS c FROM books')?.c ?? 0),
      verses: Number(queryFirst<{ c: number }>(conn, 'SELECT COUNT(*) AS c FROM verses')?.c ?? 0),
      commentaries: Number(queryFirst<{ c: number }>(conn, 'SELECT COUNT(*) AS c FROM commentary')?.c ?? 0),
      prayers: Number(queryFirst<{ c: number }>(conn, 'SELECT COUNT(*) AS c FROM prayers')?.c ?? 0),
      feasts: Number(queryFirst<{ c: number }>(conn, 'SELECT COUNT(*) AS c FROM fixed_feasts')?.c ?? 0),
      saints: Number(queryFirst<{ c: number }>(conn, 'SELECT COUNT(*) AS c FROM saints')?.c ?? 0),
    };
  },
};
