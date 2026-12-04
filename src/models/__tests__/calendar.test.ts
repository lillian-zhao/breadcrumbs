import { describe, expect, it } from '@jest/globals';

import {
  buildWeeks,
  formatLoggedDay,
  isSameDay,
  monthNames,
  parseDayParam,
  toDayParam,
  weekdayLabels,
} from '@/models/calendar';

describe('buildWeeks', () => {
  it('starts weeks on Monday and pads with days from the neighboring months', () => {
    // February 2024 starts on a Thursday and has 29 days (leap year).
    const weeks = buildWeeks(2024, 1);
    expect(weeks).toHaveLength(5);
    expect(weeks.every((week) => week.length === 7)).toBe(true);

    const first = weeks[0];
    expect(first[0].date).toEqual(new Date(2024, 0, 29)); // Monday, Jan 29
    expect(first.slice(0, 3).every((day) => !day.inMonth)).toBe(true);
    expect(first[3]).toEqual({ date: new Date(2024, 1, 1), inMonth: true });

    const inMonth = weeks.flat().filter((day) => day.inMonth);
    expect(inMonth).toHaveLength(29);
    expect(inMonth[28].date).toEqual(new Date(2024, 1, 29));
  });

  it('needs only four rows when a 28-day month starts on Monday', () => {
    // February 2021: Monday the 1st through Sunday the 28th.
    const weeks = buildWeeks(2021, 1);
    expect(weeks).toHaveLength(4);
    expect(weeks.flat().every((day) => day.inMonth)).toBe(true);
  });

  it('uses six rows when the month starts on Sunday', () => {
    // September 2024 starts on a Sunday.
    const weeks = buildWeeks(2024, 8);
    expect(weeks).toHaveLength(6);
    expect(weeks[0][6]).toEqual({ date: new Date(2024, 8, 1), inMonth: true });
  });

  it('handles December rolling into the next year', () => {
    const last = buildWeeks(2024, 11).flat().at(-1);
    expect(last?.date.getFullYear()).toBe(2025);
    expect(last?.inMonth).toBe(false);
  });
});

describe('isSameDay', () => {
  it('ignores the time of day', () => {
    expect(isSameDay(new Date(2024, 4, 3, 0, 1), new Date(2024, 4, 3, 23, 59))).toBe(true);
  });

  it('compares year, month and day', () => {
    expect(isSameDay(new Date(2024, 4, 3), new Date(2024, 4, 4))).toBe(false);
    expect(isSameDay(new Date(2024, 4, 3), new Date(2024, 5, 3))).toBe(false);
    expect(isSameDay(new Date(2024, 4, 3), new Date(2023, 4, 3))).toBe(false);
  });
});

describe('toDayParam / parseDayParam', () => {
  it('formats a date as YYYY-MM-DD with zero padding', () => {
    expect(toDayParam(new Date(2024, 0, 5, 18, 30))).toBe('2024-01-05');
    expect(toDayParam(new Date(2024, 11, 31))).toBe('2024-12-31');
  });

  it('round-trips a date (at local midnight)', () => {
    const date = new Date(2024, 6, 9);
    expect(parseDayParam(toDayParam(date))).toEqual(date);
  });

  it('takes the first value when a route param is an array', () => {
    expect(parseDayParam(['2024-03-10', '2024-03-11'])).toEqual(new Date(2024, 2, 10));
  });

  it('returns undefined for missing or malformed values', () => {
    expect(parseDayParam(undefined)).toBeUndefined();
    expect(parseDayParam('')).toBeUndefined();
    expect(parseDayParam('2024-3-10')).toBeUndefined();
    expect(parseDayParam('March 10')).toBeUndefined();
    expect(parseDayParam('2024-03-10T00:00')).toBeUndefined();
  });

  it('rejects impossible dates instead of rolling into the next month', () => {
    expect(parseDayParam('2024-02-30')).toBeUndefined();
    expect(parseDayParam('2023-02-29')).toBeUndefined(); // not a leap year
    expect(parseDayParam('2024-13-01')).toBeUndefined();
    expect(parseDayParam('2024-02-29')).toEqual(new Date(2024, 1, 29)); // leap year
  });
});

describe('formatLoggedDay', () => {
  it('reads like "Monday, January 15"', () => {
    expect(formatLoggedDay(new Date(2024, 0, 15))).toBe('Monday, January 15');
  });
});

describe('labels', () => {
  it('has 12 months starting in January and 7 weekdays starting on Monday', () => {
    expect(monthNames).toHaveLength(12);
    expect(monthNames[0]).toBe('January');
    expect(monthNames[11]).toBe('December');
    expect(weekdayLabels[0]).toBe('Mon');
    expect(weekdayLabels).toHaveLength(7);
  });
});
