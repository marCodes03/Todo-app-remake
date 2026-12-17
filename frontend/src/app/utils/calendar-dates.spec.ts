import { addDays, formatDue, isOverdue, isValidDateString } from './dates';
import {
  addMonths,
  calendarBounds,
  clampDate,
  monthGrid,
  nextMonday,
  startOfWeek,
  weekDates,
  weekdayIndex,
} from './calendar-dates';

describe('week math (Monday start)', () => {
  it('computes the Monday for any day, including Sunday', () => {
    expect(startOfWeek('2026-10-24')).toBe('2026-10-19'); // Saturday
    expect(startOfWeek('2026-10-19')).toBe('2026-10-19'); // Monday
    expect(startOfWeek('2026-10-25')).toBe('2026-10-19'); // Sunday belongs to the week that began on Monday
    expect(weekdayIndex('2026-10-25')).toBe(6);
    expect(weekdayIndex('2026-10-19')).toBe(0);
  });

  it('lists seven consecutive days across month and year boundaries', () => {
    expect(weekDates('2026-12-30')).toEqual([
      '2026-12-28',
      '2026-12-29',
      '2026-12-30',
      '2026-12-31',
      '2027-01-01',
      '2027-01-02',
      '2027-01-03',
    ]);
  });

  it('"next Monday" is always strictly in the future', () => {
    expect(nextMonday('2026-10-19')).toBe('2026-10-26'); // from a Monday
    expect(nextMonday('2026-10-25')).toBe('2026-10-26'); // from a Sunday
    expect(nextMonday('2026-10-21')).toBe('2026-10-26');
  });
});

describe('addDays / addMonths', () => {
  it('crosses month, year and leap-day boundaries', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(addDays('2027-02-28', 1)).toBe('2027-03-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });

  it('is safe across daylight-saving changes (date-only arithmetic)', () => {
    let d = '2026-01-01';
    for (let i = 0; i < 365; i++) {
      const next = addDays(d, 1);
      expect(isValidDateString(next)).toBe(true);
      expect(next > d).toBe(true);
      d = next;
    }
    expect(d).toBe('2027-01-01');
  });

  it('clamps the day when the target month is shorter', () => {
    expect(addMonths('2027-01-31', 1)).toBe('2027-02-28');
    expect(addMonths('2028-01-31', 1)).toBe('2028-02-29');
    expect(addMonths('2026-03-31', -1)).toBe('2026-02-28');
    expect(addMonths('2026-12-15', 1)).toBe('2027-01-15');
    expect(addMonths('2026-01-15', -1)).toBe('2025-12-15');
  });
});

describe('monthGrid', () => {
  it('always has 42 cells starting on a Monday and containing the whole month', () => {
    for (const month of ['2026-02-01', '2026-08-01', '2026-10-01', '2028-02-01', '2026-11-01']) {
      const grid = monthGrid(month);
      expect(grid).toHaveLength(42);
      expect(weekdayIndex(grid[0]!)).toBe(0);
      const inMonth = grid.filter((d) => d.startsWith(month.slice(0, 7)));
      expect(inMonth.length).toBeGreaterThanOrEqual(28);
      expect(inMonth[0]).toBe(month);
    }
  });

  it('October 2026 starts on Mon Sep 28; leap February has 29 days', () => {
    expect(monthGrid('2026-10-15')[0]).toBe('2026-09-28');
    expect(monthGrid('2028-02-10').filter((d) => d.startsWith('2028-02'))).toHaveLength(29);
    expect(monthGrid('2027-02-10').filter((d) => d.startsWith('2027-02'))).toHaveLength(28);
  });
});

describe('navigation bounds', () => {
  it('allows ten years either side and clamps beyond that', () => {
    const { min, max } = calendarBounds('2026-10-24');
    expect(min).toBe('2016-10-24');
    expect(max).toBe('2036-10-24');
    expect(clampDate('2000-01-01', min, max)).toBe(min);
    expect(clampDate('2050-01-01', min, max)).toBe(max);
    expect(clampDate('2026-10-24', min, max)).toBe('2026-10-24');
  });
});

describe('overdue and due labels', () => {
  const now = new Date(2026, 9, 24, 14, 30); // 24 Oct 2026, 14:30 local

  it('treats past dates as overdue, and today only once its time has passed', () => {
    expect(isOverdue('2026-10-23', null, now)).toBe(true);
    expect(isOverdue('2026-10-24', null, now)).toBe(false); // all-day today is not overdue yet
    expect(isOverdue('2026-10-24', '14:00', now)).toBe(true);
    expect(isOverdue('2026-10-24', '15:00', now)).toBe(false);
    expect(isOverdue('2026-10-25', '00:00', now)).toBe(false);
    expect(isOverdue(null, null, now)).toBe(false);
  });

  it('labels nearby days in words and appends the time', () => {
    expect(formatDue('2026-10-24', null, now)).toBe('Today');
    expect(formatDue('2026-10-25', '09:00', now)).toBe('Tomorrow, 09:00');
    expect(formatDue('2026-10-23', null, now)).toBe('Yesterday');
    expect(formatDue(null, null, now)).toBe('');
  });
});
