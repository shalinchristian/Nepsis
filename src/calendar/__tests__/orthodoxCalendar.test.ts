import { describe, it, expect } from 'vitest';
import {
  computePaschaGregorian,
  computePaschaJulian,
  getLiturgicalDay,
  gregorianToJulian,
  julianToGregorian,
  addDays,
} from '../orthodoxCalendar';

describe('Orthodox Pascha Julian Computus', () => {
  const knownPaschaDates: Array<[number, number, number]> = [
    [2020, 4, 19],
    [2021, 5, 2],
    [2022, 4, 24],
    [2023, 4, 16],
    [2024, 5, 5],
    [2025, 4, 20],
    [2026, 4, 12],
    [2027, 5, 2],
    [2028, 4, 16],
    [2029, 4, 8],
    [2030, 4, 28],
  ];

  it.each(knownPaschaDates)(
    'computes Pascha %i as %i/%i (Gregorian civil date)',
    (year, expectedMonth, expectedDay) => {
      const result = computePaschaGregorian(year);
      expect(result).toEqual({ year, month: expectedMonth, day: expectedDay });
    }
  );

  it('always falls on a Sunday', () => {
    for (let year = 2000; year <= 2050; year++) {
      const p = computePaschaGregorian(year);
      const info = getLiturgicalDay(p, 'revised_julian');
      expect(info.dayOfWeek).toBe(0);
      expect(info.paschaOffset).toBe(0);
      expect(info.moveableFeast?.rank).toBe('pascha');
    }
  });

  it('round-trips Julian and Gregorian dates cleanly', () => {
    const jul = computePaschaJulian(2026);
    const greg = julianToGregorian(jul);
    expect(gregorianToJulian(greg)).toEqual(jul);
  });
});

describe('Calendar styles (Revised Julian vs Julian)', () => {
  it('applies 13-day offset for Old Calendar in 2026', () => {
    // Civil Dec 29, 2026 = Dec 16, 2026 Julian
    const oldCal = getLiturgicalDay({ year: 2026, month: 12, day: 29 }, 'julian');
    expect(oldCal.churchDate).toEqual({ year: 2026, month: 12, day: 16 });
    expect(oldCal.fastingPeriod).toBe('Nativity Fast');

    // Civil Dec 29, 2026 = Dec 29, 2026 Revised Julian (Svyatki, Fast-Free)
    const newCal = getLiturgicalDay({ year: 2026, month: 12, day: 29 }, 'revised_julian');
    expect(newCal.churchDate).toEqual({ year: 2026, month: 12, day: 29 });
    expect(newCal.fastingLevel).toBe('fast_free');
    expect(newCal.fastingPeriod).toBe('Svyatki');
  });
});

describe('Fasting periods and moveable feasts (2026)', () => {
  const pascha2026 = { year: 2026, month: 4, day: 12 };

  it('marks Clean Monday as strict fast and start of Great Lent', () => {
    const cleanMonday = addDays(pascha2026, -48);
    const info = getLiturgicalDay(cleanMonday, 'revised_julian');
    expect(info.fastingLevel).toBe('strict');
    expect(info.fastingPeriod).toBe('Great Lent');
    expect(info.moveableFeast?.name).toContain('Clean Monday');
  });

  it('marks Palm Sunday as Fish allowed', () => {
    const palmSunday = addDays(pascha2026, -7);
    const info = getLiturgicalDay(palmSunday, 'revised_julian');
    expect(info.fastingLevel).toBe('fish');
    expect(info.moveableFeast?.rank).toBe('great');
  });

  it('marks Bright Week as Fast-Free', () => {
    for (let offset = 0; offset <= 6; offset++) {
      const info = getLiturgicalDay(addDays(pascha2026, offset), 'revised_julian');
      expect(info.fastingLevel).toBe('fast_free');
    }
  });

  it('marks Ascension (Pascha + 39) and Pentecost (Pascha + 49) as Great Feasts', () => {
    const ascension = getLiturgicalDay(addDays(pascha2026, 39), 'revised_julian');
    expect(ascension.moveableFeast?.name).toContain('Ascension');
    expect(ascension.moveableFeast?.rank).toBe('great');

    const pentecost = getLiturgicalDay(addDays(pascha2026, 49), 'revised_julian');
    expect(pentecost.moveableFeast?.name).toContain('Pentecost');
    expect(pentecost.moveableFeast?.rank).toBe('great');
  });

  it('marks Trinity Week (Pascha + 50..56) as Fast-Free', () => {
    const wedTrinity = getLiturgicalDay(addDays(pascha2026, 52), 'revised_julian');
    expect(wedTrinity.dayOfWeek).toBe(3); // Wednesday
    expect(wedTrinity.fastingLevel).toBe('fast_free');
  });

  it('handles Apostles Fast starting Monday after All Saints (Pascha + 57)', () => {
    const start = getLiturgicalDay(addDays(pascha2026, 57), 'revised_julian');
    expect(start.fastingPeriod).toBe("Apostles' Fast");
  });

  it('handles Dormition Fast and Fish on Transfiguration (Aug 6)', () => {
    const aug3 = getLiturgicalDay({ year: 2026, month: 8, day: 3 }, 'revised_julian');
    expect(aug3.fastingPeriod).toBe('Dormition Fast');
    expect(aug3.fastingLevel).toBe('strict');

    const aug6 = getLiturgicalDay({ year: 2026, month: 8, day: 6 }, 'revised_julian');
    expect(aug6.fastingPeriod).toBe('Dormition Fast');
    expect(aug6.fastingLevel).toBe('fish');
  });

  it('handles one-day strict fasts (Exaltation of the Cross Sep 14)', () => {
    const sep14 = getLiturgicalDay({ year: 2026, month: 9, day: 14 }, 'revised_julian');
    expect(sep14.fastingLevel).toBe('strict');
    expect(sep14.fastingPeriod).toBe('Exaltation of the Cross');
  });
});
