/**
 * Verse of the day selection.
 *
 * Only verses that read well on their own are eligible: from the Psalms, wisdom books,
 * Isaiah, the Gospels, and the epistles; non-empty, a comfortable
 * length, starting with a capital letter, and not opening with a conjunction. The day seed is
 * scrambled so consecutive days do not show consecutive verses.
 */
const DEVOTIONAL_BOOKS = [
  'Psalms', 'Proverbs', 'Ecclesiastes', 'Wisdom of Solomon', 'Sirach',
  'Isaiah', 'Matthew', 'Mark', 'Luke', 'John', 'Romans', '1 Corinthians',
  '2 Corinthians', 'Galatians', 'Ephesians', 'Philippians', 'Colossians',
  '1 Thessalonians', '2 Thessalonians', '1 Timothy', '2 Timothy', 'Titus',
  'Hebrews', 'James', '1 Peter', '2 Peter', '1 John', '2 John', '3 John', 'Jude',
]
  .map((n) => `'${n.replace(/'/g, "''")}'`)
  .join(', ');

const ELIGIBLE = `v.book_id IN (SELECT id FROM books WHERE name IN (${DEVOTIONAL_BOOKS}))
  AND length(trim(v.text)) BETWEEN 60 AND 260
  AND v.text NOT LIKE 'And %'
  AND v.text NOT LIKE 'Then %'
  AND v.text NOT LIKE 'But %'
  AND v.text NOT LIKE 'So %'
  AND v.text NOT LIKE 'For %'
  AND v.text NOT LIKE '%(%a)%'
  AND substr(v.text, 1, 1) BETWEEN 'A' AND 'Z'
  AND v.text NOT LIKE '%Pause.'`;

export const VOTD_COUNT_SQL = `SELECT COUNT(*) AS c FROM verses v WHERE ${ELIGIBLE}`;

export const VOTD_PICK_SQL = `SELECT v.book_id, b.name AS book_name, v.chapter, v.verse, v.text
  FROM verses v
  JOIN books b ON b.id = v.book_id
  WHERE ${ELIGIBLE}
  ORDER BY v.rowid
  LIMIT 1 OFFSET ?`;

export function verseOfDayOffset(seed: number, total: number): number {
  // Knuth multiplicative hash, kept in 32-bit integer range.
  const h = Math.imul(Math.abs(Math.trunc(seed)) >>> 0, 2654435761) >>> 0;
  return h % total;
}
