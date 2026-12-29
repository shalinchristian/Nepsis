/**
 * All content queries live here.
 *
 * The platform drivers (driver.native.ts for expo-sqlite, driver.web.ts for
 * sql.js) only open the bundled database and provide a small SqlExecutor.
 * Everything that knows the content schema is in this file, so adopting
 * schema v2 means changing this module (and the small adapters noted below),
 * not the screens.
 *
 * v2 differences this module is prepared for:
 * - books.code: used when the column exists, otherwise derived from abbr.
 * - verses.suffix: separate rows for lettered verses such as 50a.
 * - commentary(book_id, start_chapter, start_verse, end_chapter, end_verse, homily).
 * - saints.verified / fixed_feasts.verified: unverified rows are hidden.
 * - meta(schema_version, content_version): read for the content version.
 * - psalm_map: optional; the app currently computes LXX numbering in code.
 */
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
import { codeForAbbr } from './bookCodes';
import { VOTD_COUNT_SQL, VOTD_PICK_SQL, verseOfDayOffset } from './verseOfDay';

type Param = string | number;

export interface SqlExecutor {
  all<T>(sql: string, params?: Param[]): Promise<T[]>;
  first<T>(sql: string, params?: Param[]): Promise<T | null>;
}

/** Used when the content DB has no meta table (schema v1). Bump when replacing v1 content. */
export const FALLBACK_CONTENT_VERSION = '1';

interface Schema {
  schemaVersion: string;
  contentVersion: string;
  bookCodeColumn: boolean;
  verseSuffixColumn: boolean;
  commentaryV2: boolean;
  saintsVerified: boolean;
  feastsVerified: boolean;
  fts5: boolean;
}

async function columns(x: SqlExecutor, table: string): Promise<Set<string>> {
  try {
    const rows = await x.all<{ name: string }>(`PRAGMA table_info(${table})`);
    return new Set(rows.map((r) => r.name));
  } catch {
    return new Set();
  }
}

async function detectSchema(x: SqlExecutor): Promise<Schema> {
  const metaTable = await x.first<{ name: string }>(
    "SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'meta'"
  );
  let schemaVersion = '1';
  let contentVersion = FALLBACK_CONTENT_VERSION;
  if (metaTable) {
    const meta = await x.first<{ schema_version: unknown; content_version: unknown }>(
      'SELECT schema_version, content_version FROM meta LIMIT 1'
    );
    if (meta) {
      if (meta.schema_version != null) schemaVersion = String(meta.schema_version);
      if (meta.content_version != null) contentVersion = String(meta.content_version);
    }
  }
  const [books, verses, commentary, saints, feasts] = await Promise.all([
    columns(x, 'books'),
    columns(x, 'verses'),
    columns(x, 'commentary'),
    columns(x, 'saints'),
    columns(x, 'fixed_feasts'),
  ]);
  let fts5 = true;
  try {
    await x.all("SELECT rowid FROM verses_fts WHERE verses_fts MATCH '\"a\"' LIMIT 1");
  } catch {
    fts5 = false;
  }
  return {
    schemaVersion,
    contentVersion,
    bookCodeColumn: books.has('code'),
    verseSuffixColumn: verses.has('suffix'),
    commentaryV2: commentary.has('start_chapter'),
    saintsVerified: saints.has('verified'),
    feastsVerified: feasts.has('verified'),
    fts5,
  };
}

/** Reads the content version of an opened database (meta table, else the fallback constant). */
export async function readContentVersion(x: SqlExecutor): Promise<string> {
  const s = await detectSchema(x);
  return `${s.schemaVersion}:${s.contentVersion}`;
}

function tokenize(raw: string): string[] {
  return raw
    .trim()
    .split(/\s+/)
    .map((t) => t.replace(/[^a-zA-Z0-9']/g, ''))
    .filter(Boolean);
}

export function createContentDatabase(x: SqlExecutor): NepsisDatabase & {
  contentVersion(): Promise<string>;
  usesFts(): Promise<boolean>;
} {
  let schemaPromise: Promise<Schema> | null = null;
  const schema = () => (schemaPromise ??= detectSchema(x));

  const bookSelect = async () => {
    const s = await schema();
    return s.bookCodeColumn
      ? 'SELECT id, testament, name, abbr, ord, chapters, code FROM books ORDER BY ord ASC'
      : 'SELECT id, testament, name, abbr, ord, chapters FROM books ORDER BY ord ASC';
  };

  const verseSelect = async () => {
    const s = await schema();
    return s.verseSuffixColumn
      ? "SELECT book_id, chapter, verse, COALESCE(suffix, '') AS suffix, text FROM verses"
      : 'SELECT book_id, chapter, verse, text FROM verses';
  };

  const verseOrder = async () => ((await schema()).verseSuffixColumn ? 'verse ASC, suffix ASC' : 'verse ASC');

  return {
    async init() {
      await schema();
    },

    async contentVersion() {
      const s = await schema();
      return `${s.schemaVersion}:${s.contentVersion}`;
    },

    async usesFts() {
      return (await schema()).fts5;
    },

    async getBooks() {
      const rows = await x.all<Book & { code?: string }>(await bookSelect());
      return rows.map((b) => ({ ...b, code: b.code || codeForAbbr(b.abbr) }));
    },

    async getAvailableChapters(bookId) {
      const rows = await x.all<{ chapter: number }>(
        'SELECT DISTINCT chapter FROM verses WHERE book_id = ? ORDER BY chapter ASC',
        [bookId]
      );
      return rows.map((r) => Number(r.chapter));
    },

    async getChapterVerses(bookId, chapter) {
      return x.all<Verse>(
        `${await verseSelect()} WHERE book_id = ? AND chapter = ? ORDER BY ${await verseOrder()}`,
        [bookId, chapter]
      );
    },

    async getCommentaryForVerse(bookId, chapter, verse) {
      const s = await schema();
      if (s.commentaryV2) {
        // v2: a row is a homily that begins at (start_chapter, start_verse).
        return x.all<Commentary>(
          `SELECT id, book_id, start_chapter, start_verse, end_chapter, end_verse,
                  start_chapter AS chapter, start_verse AS verse_start, end_verse AS verse_end,
                  father, work, ${s.commentaryV2 ? 'homily' : 'NULL'} AS homily, text
           FROM commentary
           WHERE book_id = ?
             AND (start_chapter < ? OR (start_chapter = ? AND start_verse <= ?))
             AND (end_chapter > ? OR (end_chapter = ? AND end_verse >= ?))
           ORDER BY start_chapter ASC, start_verse ASC, id ASC`,
          [bookId, chapter, chapter, verse, chapter, chapter, verse]
        );
      }
      return x.all<Commentary>(
        `SELECT id, book_id, chapter, verse_start, verse_end, father, work, text
         FROM commentary
         WHERE book_id = ? AND chapter = ? AND verse_start <= ? AND verse_end >= ?
         ORDER BY id ASC`,
        [bookId, chapter, verse, verse]
      );
    },

    async getChapterCommentaryVerses(bookId, chapter) {
      const s = await schema();
      const set = new Set<number>();
      if (s.commentaryV2) {
        const rows = await x.all<{
          start_chapter: number;
          start_verse: number;
          end_chapter: number;
          end_verse: number;
        }>(
          `SELECT start_chapter, start_verse, end_chapter, end_verse FROM commentary
           WHERE book_id = ? AND start_chapter <= ? AND end_chapter >= ?`,
          [bookId, chapter, chapter]
        );
        const verses = await x.all<{ verse: number }>(
          'SELECT DISTINCT verse FROM verses WHERE book_id = ? AND chapter = ?',
          [bookId, chapter]
        );
        for (const v of verses) {
          const n = Number(v.verse);
          const covered = rows.some((r) => {
            const afterStart =
              Number(r.start_chapter) < chapter ||
              (Number(r.start_chapter) === chapter && Number(r.start_verse) <= n);
            const beforeEnd =
              Number(r.end_chapter) > chapter ||
              (Number(r.end_chapter) === chapter && Number(r.end_verse) >= n);
            return afterStart && beforeEnd;
          });
          if (covered) set.add(n);
        }
        return Array.from(set);
      }
      const rows = await x.all<{ verse_start: number; verse_end: number }>(
        'SELECT verse_start, verse_end FROM commentary WHERE book_id = ? AND chapter = ?',
        [bookId, chapter]
      );
      for (const r of rows) {
        for (let v = Number(r.verse_start); v <= Number(r.verse_end); v++) set.add(v);
      }
      return Array.from(set);
    },

    async searchVerses(query, limit = 50) {
      const tokens = tokenize(query);
      if (tokens.length === 0) return [];
      const s = await schema();
      const suffixCol = s.verseSuffixColumn ? ", COALESCE(v.suffix, '') AS suffix" : '';
      if (s.fts5) {
        const ftsQuery = tokens.map((t) => `"${t}"*`).join(' AND ');
        return x.all<SearchHit>(
          `SELECT v.book_id, b.name AS book_name, b.abbr AS book_abbr, v.chapter, v.verse${suffixCol}, v.text
           FROM verses_fts f
           JOIN verses v ON v.rowid = f.rowid
           JOIN books b ON b.id = v.book_id
           WHERE verses_fts MATCH ? AND length(trim(v.text)) > 0
           ORDER BY CASE b.testament WHEN 'OT' THEN 0 ELSE 1 END, b.ord ASC, v.chapter ASC, v.verse ASC
           LIMIT ?`,
          [ftsQuery, limit]
        );
      }
      // sql.js ships without FTS5, so web search uses a substring match.
      const where = tokens.map(() => 'v.text LIKE ?').join(' AND ');
      return x.all<SearchHit>(
        `SELECT v.book_id, b.name AS book_name, b.abbr AS book_abbr, v.chapter, v.verse${suffixCol}, v.text
         FROM verses v
         JOIN books b ON b.id = v.book_id
         WHERE ${where} AND length(trim(v.text)) > 0
         ORDER BY CASE b.testament WHEN 'OT' THEN 0 ELSE 1 END, b.ord ASC, v.chapter ASC, v.verse ASC
         LIMIT ?`,
        [...tokens.map((t) => `%${t}%`), limit]
      );
    },

    async getVerseOfTheDay(seed) {
      const countRow = await x.first<{ c: number }>(VOTD_COUNT_SQL);
      const total = Number(countRow?.c ?? 0);
      if (total === 0) return null;
      return x.first<VerseOfDay>(VOTD_PICK_SQL, [verseOfDayOffset(seed, total)]);
    },

    async getPrayersByCategory(category: PrayerCategory) {
      return x.all<Prayer>(
        'SELECT id, category, ord, title, text, source FROM prayers WHERE category = ? ORDER BY ord ASC',
        [category]
      );
    },

    async getPrayerById(id) {
      return x.first<Prayer>(
        'SELECT id, category, ord, title, text, source FROM prayers WHERE id = ?',
        [id]
      );
    },

    async getFixedFeasts(month, day) {
      const s = await schema();
      const verified = s.feastsVerified ? ' AND verified = 1' : '';
      return x.all<FixedFeast>(
        `SELECT month, day, name, rank FROM fixed_feasts WHERE month = ? AND day = ?${verified}`,
        [month, day]
      );
    },

    async getFixedFeastsForMonth(month) {
      const s = await schema();
      const verified = s.feastsVerified ? ' AND verified = 1' : '';
      return x.all<FixedFeast>(
        `SELECT month, day, name, rank FROM fixed_feasts WHERE month = ?${verified} ORDER BY day ASC`,
        [month]
      );
    },

    async getSaints(month, day) {
      const s = await schema();
      const verified = s.saintsVerified ? ' AND verified = 1' : '';
      return x.all<Saint>(
        `SELECT month, day, name FROM saints WHERE month = ? AND day = ?${verified}`,
        [month, day]
      );
    },

    async getStats(): Promise<DbStats> {
      const s = await schema();
      const count = async (sql: string) => Number((await x.first<{ c: number }>(sql))?.c ?? 0);
      return {
        books: await count('SELECT COUNT(*) AS c FROM books'),
        verses: await count('SELECT COUNT(*) AS c FROM verses'),
        commentaries: await count('SELECT COUNT(*) AS c FROM commentary'),
        prayers: await count('SELECT COUNT(*) AS c FROM prayers'),
        feasts: await count(
          `SELECT COUNT(*) AS c FROM fixed_feasts${s.feastsVerified ? ' WHERE verified = 1' : ''}`
        ),
        saints: await count(
          `SELECT COUNT(*) AS c FROM saints${s.saintsVerified ? ' WHERE verified = 1' : ''}`
        ),
      };
    },
  };
}
