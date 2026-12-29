/**
 * Stable book codes.
 *
 * User data (bookmarks, highlights, notes, reading position) is keyed by these
 * codes rather than numeric book ids, so it survives content database updates
 * that renumber books. Schema v1 has no `code` column, so codes are derived
 * from the v1 `abbr`. Schema v2 adds `books.code`; when present, that value is
 * used instead (see contentRepository.ts).
 *
 * The combined v1 book "Ezra and Nehemiah" uses EZR_NEH. v2 splits it into EZR
 * and NEH; userStore migrates EZR_NEH entries by chapter (Nehemiah starts at
 * chapter 11 in v1).
 */
export const V1_ABBR_TO_CODE: Record<string, string> = {
  Gen: 'GEN', Exod: 'EXO', Lev: 'LEV', Num: 'NUM', Deut: 'DEU', Josh: 'JOS',
  Judg: 'JDG', Ruth: 'RUT', '1Kgdms': '1SA', '2Kgdms': '2SA', '3Kgdms': '1KI',
  '4Kgdms': '2KI', '1Chr': '1CH', '2Chr': '2CH', '1Esdr': '1ES',
  'Ezr-Neh': 'EZR_NEH', Esth: 'EST', Jdt: 'JDT', Tob: 'TOB', '1Macc': '1MA',
  '2Macc': '2MA', '3Macc': '3MA', Ps: 'PSA', Job: 'JOB', Prov: 'PRO',
  Eccl: 'ECC', Song: 'SNG', Wis: 'WIS', Sir: 'SIR', Hos: 'HOS', Amos: 'AMO',
  Mic: 'MIC', Joel: 'JOL', Obad: 'OBA', Jon: 'JON', Nah: 'NAM', Hab: 'HAB',
  Zeph: 'ZEP', Hag: 'HAG', Zech: 'ZEC', Mal: 'MAL', Isa: 'ISA', Jer: 'JER',
  Bar: 'BAR', Lam: 'LAM', EpJer: 'LJE', Ezek: 'EZK', Dan: 'DAN', Sus: 'SUS',
  Bel: 'BEL', PrMan: 'MAN', '4Macc': '4MA',
  Matt: 'MAT', Mark: 'MRK', Luke: 'LUK', John: 'JHN', Acts: 'ACT', Rom: 'ROM',
  '1Cor': '1CO', '2Cor': '2CO', Gal: 'GAL', Eph: 'EPH', Phil: 'PHP', Col: 'COL',
  '1Thess': '1TH', '2Thess': '2TH', '1Tim': '1TI', '2Tim': '2TI', Titus: 'TIT',
  Phlm: 'PHM', Heb: 'HEB', Jas: 'JAS', '1Pet': '1PE', '2Pet': '2PE',
  '1John': '1JN', '2John': '2JN', '3John': '3JN', Jude: 'JUD', Rev: 'REV',
};

export const JOHN_CODE = 'JHN';

export function codeForAbbr(abbr: string): string {
  return V1_ABBR_TO_CODE[abbr] ?? abbr.toUpperCase().replace(/[^A-Z0-9]/g, '_');
}
