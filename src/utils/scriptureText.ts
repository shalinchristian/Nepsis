/**
 * Helpers for quirks in the bundled scripture text.
 */

/** A verse row whose text is empty in the source edition (e.g. Luke 17:36). */
export function isOmittedVerse(text: string | null | undefined): boolean {
  return !text || text.trim().length === 0;
}

export const OMITTED_VERSE_LABEL = 'Omitted in this text';

export type TextSegment = { kind: 'text' | 'marker' | 'supplied'; value: string };

/**
 * Splits verse text into plain text, lettered sub-verse markers such as "(50a)"
 * (Brenton folds these into the parent verse), and [bracketed] words supplied
 * by the translator.
 */
export function splitVerseText(text: string): TextSegment[] {
  const out: TextSegment[] = [];
  const re = /\((\d+[a-z])\)|\[([^\]]+)\]/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    if (m.index > last) out.push({ kind: 'text', value: text.slice(last, m.index) });
    if (m[1]) out.push({ kind: 'marker', value: m[1] });
    else out.push({ kind: 'supplied', value: m[2] });
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push({ kind: 'text', value: text.slice(last) });
  return out;
}

/** Plain text for read-aloud and previews: drops sub-verse markers and brackets. */
export function plainVerseText(text: string): string {
  return text
    .replace(/\s*\(\d+[a-z]\)\s*/g, ' ')
    .replace(/\[([^\]]+)\]/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

const EZRA_NEHEMIAH_NAME = 'Ezra and Nehemiah (2 Esdras)';

export function isEzraNehemiah(bookName: string): boolean {
  return bookName === EZRA_NEHEMIAH_NAME || bookName.startsWith('Ezra and Nehemiah');
}

/** Nehemiah begins at chapter 11 of the combined book. */
export const NEHEMIAH_START_CHAPTER = 11;

/**
 * Reader heading for a chapter. Psalms show LXX numbering with the Hebrew
 * equivalent handled by the caller; Ezra–Nehemiah shows which book a chapter is in.
 */
export function ezraNehemiahLabel(chapter: number): string {
  return chapter < NEHEMIAH_START_CHAPTER
    ? `Ezra ${chapter}`
    : `Nehemiah ${chapter - NEHEMIAH_START_CHAPTER + 1}`;
}

import { formatChapterTitle } from './psalmNumbering';

/** Chapter title used across the app, including the Ezra–Nehemiah split. */
export function displayChapterTitle(bookName: string, chapter: number): string {
  if (isEzraNehemiah(bookName)) return ezraNehemiahLabel(chapter);
  return formatChapterTitle(bookName, chapter);
}
