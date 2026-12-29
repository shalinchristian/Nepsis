/**
 * Septuagint (LXX) to Hebrew/Masoretic (KJV) Psalm numbering mapping.
 *
 * Orthodox Bibles (including Brenton's Septuagint) follow LXX Psalm numbering,
 * which differs from Hebrew/KJV numbering for Psalms 9–147.
 *
 * Summary of differences:
 *   - LXX 1–8    = Heb 1–8
 *   - LXX 9      = Heb 9–10 (combined)
 *   - LXX 10–112 = Heb 11–113 (+1)
 *   - LXX 113    = Heb 114–115 (combined)
 *   - LXX 114–115 = Heb 116 (split)
 *   - LXX 116–145 = Heb 117–146 (+1)
 *   - LXX 146–147 = Heb 147 (split)
 *   - LXX 148–150 = Heb 148–150
 *   - LXX 151    = Psalm 151 (Orthodox canon; not in Hebrew/KJV)
 */

export function isPsalmsBook(bookName: string): boolean {
  const lower = bookName.trim().toLowerCase();
  return lower === 'psalms' || lower === 'psalm' || lower === 'psalter';
}

export function lxxToHebrewPsalm(lxxChapter: number): string | null {
  if (lxxChapter >= 1 && lxxChapter <= 8) return null; // same
  if (lxxChapter === 9) return '9–10';
  if (lxxChapter >= 10 && lxxChapter <= 112) return String(lxxChapter + 1);
  if (lxxChapter === 113) return '114–115';
  if (lxxChapter === 114) return '116:1–9';
  if (lxxChapter === 115) return '116:10–19';
  if (lxxChapter >= 116 && lxxChapter <= 145) return String(lxxChapter + 1);
  if (lxxChapter === 146) return '147:1–11';
  if (lxxChapter === 147) return '147:12–20';
  if (lxxChapter >= 148 && lxxChapter <= 150) return null; // same
  if (lxxChapter === 151) return 'LXX only';
  return null;
}

export function formatChapterTitle(bookName: string, chapter: number): string {
  if (isPsalmsBook(bookName)) {
    const heb = lxxToHebrewPsalm(chapter);
    if (heb) {
      return `Psalm ${chapter} (Heb. ${heb})`;
    }
    return `Psalm ${chapter}`;
  }
  return `${bookName} ${chapter}`;
}
