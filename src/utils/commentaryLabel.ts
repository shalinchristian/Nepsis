/**
 * Labels for Chrysostom commentary rows.
 *
 * Each row covers the passage from where one homily begins up to where the next
 * homily begins, so the label presents it as a homily on a passage rather than
 * as an explanation of one exact verse.
 */
export function commentaryLabel(
  bookName: string,
  c: {
    chapter: number;
    verse_start: number;
    verse_end: number;
    work: string;
    start_chapter?: number;
    start_verse?: number;
    homily?: string | null;
  }
): string {
  // Schema v2 stores where each homily begins; show it that way.
  if (c.start_chapter != null && c.start_verse != null) {
    const name = c.homily ? `Homily ${c.homily}` : 'Homily';
    return `${name} begins at ${bookName} ${c.start_chapter}:${c.start_verse}`;
  }
  const { chapter, verse_start: verseStart, verse_end: verseEnd, work } = c;
  const passage =
    verseStart === verseEnd
      ? `${bookName} ${chapter}:${verseStart}`
      : `${bookName} ${chapter}:${verseStart}–${verseEnd}`;
  const homily = work.match(/Homily\s+([IVXLCDM]+|\d+)\s*$/i);
  if (homily) return `Homily ${homily[1]} on ${passage}`;
  if (/Commentary/i.test(work)) return `Commentary on ${passage}`;
  return `Homily on ${passage}`;
}

/** Source line under the label, e.g. "Homilies on John and Hebrews (NPNF1-14)". */
export function commentarySource(work: string): string {
  const idx = work.lastIndexOf(', ');
  return idx > 0 ? work.slice(0, idx) : work;
}
