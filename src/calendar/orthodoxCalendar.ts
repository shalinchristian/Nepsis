/**
 * Orthodox Liturgical Calendar Engine
 *
 * Pure TypeScript implementation of:
 * - Julian Computus for Orthodox Pascha
 * - Exact Julian Day Number (JDN) conversion between Julian and Gregorian dates
 * - Both Revised Julian ("New Calendar") and Julian ("Old Calendar") fixed dates
 * - Moveable feasts, Great Lent, Holy Week, Bright Week, Apostles' Fast,
 *   Dormition Fast, Nativity Fast, Svyatki, one-day fasts, and Wed/Fri fasts.
 */

export type CalendarStyle = 'revised_julian' | 'julian';

export type FastingLevel =
  | 'fast_free'
  | 'no_fast'
  | 'dairy'
  | 'fish'
  | 'wine_oil'
  | 'strict';

export interface SimpleDate {
  year: number;
  month: number; // 1–12
  day: number;   // 1–31
}

export interface MoveableFeast {
  name: string;
  rank: 'pascha' | 'great' | 'major' | 'minor';
}

export interface LiturgicalDayInfo {
  civilDate: SimpleDate;
  churchDate: SimpleDate; // date used to look up fixed_feasts and saints
  dayOfWeek: number;      // 0 = Sunday .. 6 = Saturday
  paschaDate: SimpleDate; // civil Gregorian date of Pascha for this civil year
  paschaOffset: number;   // days relative to Pascha (0 = Pascha)
  fastingLevel: FastingLevel;
  fastingLabel: string;
  fastingPeriod: string | null;
  seasonName: string;
  moveableFeast: MoveableFeast | null;
}

// ---------------------------------------------------------------------------
// Julian Day Number (JDN) helpers
// ---------------------------------------------------------------------------

export function gregorianToJdn(year: number, month: number, day: number): number {
  const a = Math.floor((14 - month) / 12);
  const y = year + 4800 - a;
  const m = month + 12 * a - 3;
  return (
    day +
    Math.floor((153 * m + 2) / 5) +
    365 * y +
    Math.floor(y / 4) -
    Math.floor(y / 100) +
    Math.floor(y / 400) -
    32045
  );
}

export function jdnToGregorian(jdn: number): SimpleDate {
  const a = jdn + 32044;
  const b = Math.floor((4 * a + 3) / 146097);
  const c = a - Math.floor((146097 * b) / 4);
  const d = Math.floor((4 * c + 3) / 1461);
  const e = c - Math.floor((1461 * d) / 4);
  const m = Math.floor((5 * e + 2) / 153);
  const day = e - Math.floor((153 * m + 2) / 5) + 1;
  const month = m + 3 - 12 * Math.floor(m / 10);
  const year = 100 * b + d - 4800 + Math.floor(m / 10);
  return { year, month, day };
}

export function julianToJdn(year: number, month: number, day: number): number {
  const a = Math.floor((14 - month) / 12);
  const y = year + 4800 - a;
  const m = month + 12 * a - 3;
  return (
    day +
    Math.floor((153 * m + 2) / 5) +
    365 * y +
    Math.floor(y / 4) -
    32083
  );
}

export function jdnToJulian(jdn: number): SimpleDate {
  const b = 0;
  const c = jdn + 32082;
  const d = Math.floor((4 * c + 3) / 1461);
  const e = c - Math.floor((1461 * d) / 4);
  const m = Math.floor((5 * e + 2) / 153);
  const day = e - Math.floor((153 * m + 2) / 5) + 1;
  const month = m + 3 - 12 * Math.floor(m / 10);
  const year = b * 100 + d - 4800 + Math.floor(m / 10);
  return { year, month, day };
}

export function julianToGregorian(date: SimpleDate): SimpleDate {
  return jdnToGregorian(julianToJdn(date.year, date.month, date.day));
}

export function gregorianToJulian(date: SimpleDate): SimpleDate {
  return jdnToJulian(gregorianToJdn(date.year, date.month, date.day));
}

/**
 * Day of week from JDN: 0 = Sunday, 1 = Monday, ..., 6 = Saturday.
 */
export function dayOfWeekFromJdn(jdn: number): number {
  return (jdn + 1) % 7;
}

export function addDays(date: SimpleDate, days: number): SimpleDate {
  return jdnToGregorian(gregorianToJdn(date.year, date.month, date.day) + days);
}

export function diffDays(a: SimpleDate, b: SimpleDate): number {
  return gregorianToJdn(a.year, a.month, a.day) - gregorianToJdn(b.year, b.month, b.day);
}

// ---------------------------------------------------------------------------
// Orthodox Pascha (Julian Computus -> Gregorian civil date)
// ---------------------------------------------------------------------------

/**
 * Computes Orthodox Pascha in the Julian calendar using Meeus's Julian algorithm.
 */
export function computePaschaJulian(year: number): SimpleDate {
  const a = year % 4;
  const b = year % 7;
  const c = year % 19;
  const d = (19 * c + 15) % 30;
  const e = (2 * a + 4 * b - d + 34) % 7;
  const month = Math.floor((d + e + 114) / 31); // 3 = March, 4 = April
  const day = ((d + e + 114) % 31) + 1;
  return { year, month, day };
}

/**
 * Computes Orthodox Pascha as a civil Gregorian date (identical for both
 * Revised Julian and Julian Orthodox jurisdictions).
 */
export function computePaschaGregorian(year: number): SimpleDate {
  return julianToGregorian(computePaschaJulian(year));
}

/**
 * Returns the church date (used to look up fixed feasts & saints) for a civil date.
 * - Revised Julian ("New Calendar"): matches Gregorian until 2800 AD.
 * - Julian ("Old Calendar"): converts Gregorian civil date to Julian date (-13 days in 1900–2099).
 */
export function getChurchDate(civilDate: SimpleDate, style: CalendarStyle): SimpleDate {
  if (style === 'julian') {
    return gregorianToJulian(civilDate);
  }
  return { ...civilDate };
}

// ---------------------------------------------------------------------------
// Moveable Feasts & Liturgical Rules
// ---------------------------------------------------------------------------

const MOVEABLE_FEASTS: Record<number, MoveableFeast> = {
  [-70]: { name: 'Sunday of the Publican and the Pharisee', rank: 'minor' },
  [-63]: { name: 'Sunday of the Prodigal Son', rank: 'minor' },
  [-56]: { name: 'Meatfare Sunday (Last Judgment)', rank: 'minor' },
  [-49]: { name: 'Forgiveness Sunday (Cheesefare)', rank: 'minor' },
  [-48]: { name: 'Clean Monday (Beginning of Great Lent)', rank: 'minor' },
  [-42]: { name: 'Sunday of Orthodoxy', rank: 'major' },
  [-35]: { name: 'Sunday of St. Gregory Palamas', rank: 'minor' },
  [-28]: { name: 'Sunday of the Veneration of the Cross', rank: 'major' },
  [-21]: { name: 'Sunday of St. John Climacus', rank: 'minor' },
  [-14]: { name: 'Sunday of St. Mary of Egypt', rank: 'minor' },
  [-8]: { name: 'Lazarus Saturday', rank: 'major' },
  [-7]: { name: 'Palm Sunday (Entry of Our Lord into Jerusalem)', rank: 'great' },
  [-3]: { name: 'Great and Holy Thursday', rank: 'major' },
  [-2]: { name: 'Great and Holy Friday', rank: 'major' },
  [-1]: { name: 'Great and Holy Saturday', rank: 'major' },
  [0]: { name: 'PASCHA — The Resurrection of Our Lord Jesus Christ', rank: 'pascha' },
  [7]: { name: 'Thomas Sunday (Antipascha)', rank: 'major' },
  [14]: { name: 'Sunday of the Myrrh-Bearing Women', rank: 'minor' },
  [39]: { name: 'Ascension of Our Lord Jesus Christ', rank: 'great' },
  [49]: { name: 'Holy Pentecost (Descent of the Holy Spirit)', rank: 'great' },
  [50]: { name: 'Day of the Holy Spirit', rank: 'major' },
  [56]: { name: 'Sunday of All Saints', rank: 'major' },
};

export function getSeasonName(offset: number, churchDate: SimpleDate): string {
  if (offset >= -70 && offset <= -49) return 'Pre-Lenten Triodion';
  if (offset >= -48 && offset <= -8) return 'Great Lent';
  if (offset >= -7 && offset <= -1) return 'Holy Week';
  if (offset >= 0 && offset <= 6) return 'Bright Week';
  if (offset >= 7 && offset <= 49) return 'Paschal Season (Pentecostarion)';
  if (churchDate.month === 11 && churchDate.day >= 15) return 'Nativity Fast';
  if (churchDate.month === 12 && churchDate.day <= 24) return 'Nativity Fast';
  if ((churchDate.month === 12 && churchDate.day >= 25) || (churchDate.month === 1 && churchDate.day <= 5)) {
    return 'Nativity Season (Twelve Days)';
  }
  if (churchDate.month === 8 && churchDate.day >= 1 && churchDate.day <= 14) {
    return 'Dormition Fast';
  }
  return 'Ordinary Time (After Pentecost)';
}

function isFixedDateInRange(
  date: SimpleDate,
  startMonth: number,
  startDay: number,
  endMonth: number,
  endDay: number
): boolean {
  const val = date.month * 100 + date.day;
  const start = startMonth * 100 + startDay;
  const end = endMonth * 100 + endDay;
  if (start <= end) {
    return val >= start && val <= end;
  }
  // Wraps across year boundary (e.g. Dec 25 - Jan 4)
  return val >= start || val <= end;
}

/**
 * Computes full liturgical information (dates, moveable feast, fasting level,
 * season) for any civil Gregorian date and calendar style.
 */
export function getLiturgicalDay(
  civilDate: SimpleDate,
  style: CalendarStyle
): LiturgicalDayInfo {
  const jdn = gregorianToJdn(civilDate.year, civilDate.month, civilDate.day);
  const dayOfWeek = dayOfWeekFromJdn(jdn); // 0=Sun, 3=Wed, 5=Fri, 6=Sat
  const churchDate = getChurchDate(civilDate, style);
  const paschaDate = computePaschaGregorian(civilDate.year);
  const paschaJdn = gregorianToJdn(paschaDate.year, paschaDate.month, paschaDate.day);
  const paschaOffset = jdn - paschaJdn;

  const moveableFeast = MOVEABLE_FEASTS[paschaOffset] ?? null;
  const seasonName = getSeasonName(paschaOffset, churchDate);

  // Determine if within Apostles' Fast:
  // Starts Monday after All Saints (Pascha + 57) and ends June 28 (church date).
  const apostlesStartJdn = paschaJdn + 57;
  const apostlesEndCivil =
    style === 'julian'
      ? julianToGregorian({ year: civilDate.year, month: 6, day: 28 })
      : { year: civilDate.year, month: 6, day: 28 };
  const apostlesEndJdn = gregorianToJdn(
    apostlesEndCivil.year,
    apostlesEndCivil.month,
    apostlesEndCivil.day
  );
  const inApostlesFast =
    apostlesStartJdn <= apostlesEndJdn && jdn >= apostlesStartJdn && jdn <= apostlesEndJdn;

  const isAnnunciation = churchDate.month === 3 && churchDate.day === 25;
  const isTransfiguration = churchDate.month === 8 && churchDate.day === 6;
  const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
  const isWedOrFri = dayOfWeek === 3 || dayOfWeek === 5;

  let fastingLevel: FastingLevel = 'no_fast';
  let fastingLabel = 'No Fast';
  let fastingPeriod: string | null = null;

  // 1. Fast-free weeks / periods (highest priority)
  if (paschaOffset >= 0 && paschaOffset <= 6) {
    fastingLevel = 'fast_free';
    fastingLabel = 'Fast-Free (Bright Week)';
    fastingPeriod = 'Bright Week';
  } else if (paschaOffset >= 50 && paschaOffset <= 56) {
    fastingLevel = 'fast_free';
    fastingLabel = 'Fast-Free (Trinity Week)';
    fastingPeriod = 'Trinity Week';
  } else if (paschaOffset >= -70 && paschaOffset <= -64) {
    fastingLevel = 'fast_free';
    fastingLabel = 'Fast-Free (Publican & Pharisee)';
    fastingPeriod = 'Week of the Publican and the Pharisee';
  } else if (isFixedDateInRange(churchDate, 12, 25, 1, 4)) {
    fastingLevel = 'fast_free';
    fastingLabel = 'Fast-Free (Twelve Days of Nativity)';
    fastingPeriod = 'Svyatki';
  }
  // 2. Cheesefare Week (-55..-49)
  else if (paschaOffset >= -55 && paschaOffset <= -49) {
    fastingLevel = 'dairy';
    fastingLabel = 'Cheesefare — Dairy & Fish Allowed (No Meat)';
    fastingPeriod = 'Cheesefare Week';
  }
  // 3. Great Lent & Holy Week (-48..-1)
  else if (paschaOffset >= -48 && paschaOffset <= -1) {
    fastingPeriod = paschaOffset >= -7 ? 'Holy Week' : 'Great Lent';
    if (paschaOffset === -7) {
      fastingLevel = 'fish';
      fastingLabel = 'Fish, Wine & Oil Allowed (Palm Sunday)';
    } else if (isAnnunciation && paschaOffset < -6) {
      fastingLevel = 'fish';
      fastingLabel = 'Fish, Wine & Oil Allowed (Annunciation)';
    } else if (paschaOffset === -8) {
      fastingLevel = 'wine_oil';
      fastingLabel = 'Wine, Oil & Caviar Allowed (Lazarus Saturday)';
    } else if (paschaOffset >= -6 && paschaOffset <= -1) {
      fastingLevel = 'strict';
      fastingLabel = 'Strict Fast (Holy Week)';
    } else if (isWeekend) {
      fastingLevel = 'wine_oil';
      fastingLabel = 'Wine & Oil Allowed (Great Lent)';
    } else {
      fastingLevel = 'strict';
      fastingLabel = 'Strict Fast (Great Lent)';
    }
  }
  // 4. Dormition Fast (Aug 1 – Aug 14 church date)
  else if (isFixedDateInRange(churchDate, 8, 1, 8, 14)) {
    fastingPeriod = 'Dormition Fast';
    if (isTransfiguration) {
      fastingLevel = 'fish';
      fastingLabel = 'Fish, Wine & Oil Allowed (Transfiguration)';
    } else if (isWeekend) {
      fastingLevel = 'wine_oil';
      fastingLabel = 'Wine & Oil Allowed (Dormition Fast)';
    } else {
      fastingLevel = 'strict';
      fastingLabel = 'Strict Fast (Dormition Fast)';
    }
  }
  // 5. Nativity Fast (Nov 15 – Dec 24 church date)
  else if (isFixedDateInRange(churchDate, 11, 15, 12, 24)) {
    fastingPeriod = 'Nativity Fast';
    const isFinalDays = churchDate.month === 12 && churchDate.day >= 20;
    if (isFinalDays) {
      fastingLevel = isWeekend ? 'wine_oil' : 'strict';
      fastingLabel = isWeekend
        ? 'Wine & Oil Allowed (Nativity Forefeast)'
        : 'Strict Fast (Nativity Forefeast)';
    } else if (isWeekend) {
      fastingLevel = 'fish';
      fastingLabel = 'Fish, Wine & Oil Allowed (Nativity Fast)';
    } else if (isWedOrFri) {
      fastingLevel = 'strict';
      fastingLabel = 'Strict Fast (Nativity Fast)';
    } else {
      fastingLevel = 'wine_oil';
      fastingLabel = 'Wine & Oil Allowed (Nativity Fast)';
    }
  }
  // 6. Apostles' Fast
  else if (inApostlesFast) {
    fastingPeriod = "Apostles' Fast";
    if (isWeekend) {
      fastingLevel = 'fish';
      fastingLabel = "Fish, Wine & Oil Allowed (Apostles' Fast)";
    } else if (isWedOrFri) {
      fastingLevel = 'strict';
      fastingLabel = "Strict Fast (Apostles' Fast)";
    } else {
      fastingLevel = 'wine_oil';
      fastingLabel = "Wine & Oil Allowed (Apostles' Fast)";
    }
  }
  // 7. Strict one-day fasts
  else if (
    (churchDate.month === 1 && churchDate.day === 5) ||
    (churchDate.month === 8 && churchDate.day === 29) ||
    (churchDate.month === 9 && churchDate.day === 14)
  ) {
    fastingLevel = 'strict';
    if (churchDate.month === 1) {
      fastingLabel = 'Strict Fast (Eve of Theophany)';
      fastingPeriod = 'Eve of Theophany';
    } else if (churchDate.month === 8) {
      fastingLabel = 'Strict Fast (Beheading of St. John)';
      fastingPeriod = 'Beheading of St. John the Baptist';
    } else {
      fastingLabel = 'Strict Fast (Exaltation of the Cross)';
      fastingPeriod = 'Exaltation of the Cross';
    }
  }
  // 8. Weekly Wednesday & Friday fast
  else if (isWedOrFri) {
    if (isAnnunciation || isTransfiguration) {
      fastingLevel = 'fish';
      fastingLabel = 'Fish, Wine & Oil Allowed';
    } else {
      fastingLevel = 'strict';
      fastingLabel = dayOfWeek === 3 ? 'Wednesday Fast' : 'Friday Fast';
    }
  }

  return {
    civilDate,
    churchDate,
    dayOfWeek,
    paschaDate,
    paschaOffset,
    fastingLevel,
    fastingLabel,
    fastingPeriod,
    seasonName,
    moveableFeast,
  };
}

/**
 * Helper to convert a JS Date (local time) to SimpleDate.
 */
export function dateToSimple(d: Date): SimpleDate {
  return {
    year: d.getFullYear(),
    month: d.getMonth() + 1,
    day: d.getDate(),
  };
}

export function formatSimpleDate(d: SimpleDate): string {
  const months = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
  ];
  return `${months[d.month - 1]} ${d.day}, ${d.year}`;
}

export function formatShortDate(d: SimpleDate): string {
  const months = [
    'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
    'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
  ];
  return `${months[d.month - 1]} ${d.day}`;
}

export function getDaysInMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate();
}

export function getKeyForDate(d: SimpleDate): string {
  const mm = String(d.month).padStart(2, '0');
  const dd = String(d.day).padStart(2, '0');
  return `${d.year}-${mm}-${dd}`;
}
