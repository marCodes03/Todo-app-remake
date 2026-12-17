import { PomodoroLog, PomodoroMode, Task } from '../models/task.models';
import { completionRate, priorityBreakdown, streak, totals, trend, weeklyBuckets } from './analytics-calc';

let n = 0;
/** A log completed at a local date/time (so the tests behave the same in any time zone). */
const log = (y: number, m: number, d: number, h = 12, min = 0, over: Partial<PomodoroLog> = {}): PomodoroLog => ({
  id: `l${n++}`,
  taskId: null,
  durationMinutes: 25,
  mode: 'Focus' as PomodoroMode,
  completedAt: new Date(y, m - 1, d, h, min).toISOString(),
  updatedAt: '2026-01-01T00:00:00Z',
  deletedAt: null,
  ...over,
});

const task = (over: Partial<Task>): Task => ({
  id: `t${n++}`,
  title: 't',
  description: '',
  statusCode: 'TODO',
  priorityCode: 'MEDIUM',
  position: 0,
  estimatedPomodoros: 2,
  completedPomodoros: 0,
  dueDate: null,
  dueTime: null,
  archived: false,
  createdDate: '2026-01-01T00:00:00Z',
  completedDate: null,
  updatedAt: '2026-01-01T00:00:00Z',
  deletedAt: null,
  subtasks: [],
  ...over,
});

describe('totals', () => {
  it('counts only Focus sessions and sums their real durations (not a fixed 25 minutes)', () => {
    const t = totals([
      log(2026, 10, 20, 9, 0, { durationMinutes: 50 }),
      log(2026, 10, 20, 10, 0, { durationMinutes: 25 }),
      log(2026, 10, 20, 11, 0, { mode: 'ShortBreak', durationMinutes: 5 }),
      log(2026, 10, 20, 12, 0, { mode: 'LongBreak', durationMinutes: 15 }),
      log(2026, 10, 20, 13, 0, { deletedAt: '2026-10-21T00:00:00Z' }),
    ]);
    expect(t).toEqual({ pomodoros: 2, focusMinutes: 75, focusHours: 1.3 });
  });

  it('rounds hours to one decimal and handles no data', () => {
    expect(totals([log(2026, 10, 1, 9, 0, { durationMinutes: 20 })]).focusHours).toBe(0.3);
    expect(totals([])).toEqual({ pomodoros: 0, focusMinutes: 0, focusHours: 0 });
  });
});

describe('completionRate', () => {
  it('is Done divided by non-archived tasks, rounded', () => {
    const tasks = [
      task({ statusCode: 'DONE' }),
      task({ statusCode: 'DONE' }),
      task({ statusCode: 'TODO' }),
    ];
    expect(completionRate(tasks)).toBe(67);
  });

  it('ignores archived and deleted tasks on both sides', () => {
    const tasks = [
      task({ statusCode: 'DONE', archived: true }),
      task({ statusCode: 'TODO', deletedAt: '2026-10-01T00:00:00Z' }),
      task({ statusCode: 'DONE' }),
      task({ statusCode: 'IN_PROGRESS' }),
    ];
    expect(completionRate(tasks)).toBe(50);
  });

  it('is null (not 0 or NaN) when there is nothing to measure', () => {
    expect(completionRate([])).toBeNull();
    expect(completionRate([task({ statusCode: 'DONE', archived: true })])).toBeNull();
  });
});

describe('weeklyBuckets', () => {
  const today = '2026-10-24'; // a Saturday; the week runs Mon 19 to Sun 25

  it('returns Monday to Sunday with sessions attributed to the right local day', () => {
    const buckets = weeklyBuckets(
      [
        log(2026, 10, 19, 8),
        log(2026, 10, 19, 9, 0, { durationMinutes: 50 }),
        log(2026, 10, 22, 15),
        log(2026, 10, 25, 20),
      ],
      today,
    );
    expect(buckets.map((b) => b.date)).toEqual([
      '2026-10-19', '2026-10-20', '2026-10-21', '2026-10-22', '2026-10-23', '2026-10-24', '2026-10-25',
    ]);
    expect(buckets.map((b) => b.pomodoros)).toEqual([2, 0, 0, 1, 0, 0, 1]);
    expect(buckets[0]).toMatchObject({ pomodoros: 2, minutes: 75 });
  });

  it('uses the local day, so 23:59 and 00:00 land on different days', () => {
    const buckets = weeklyBuckets([log(2026, 10, 20, 23, 59), log(2026, 10, 21, 0, 0)], today);
    expect(buckets[1]!.pomodoros).toBe(1); // Tue
    expect(buckets[2]!.pomodoros).toBe(1); // Wed
  });

  it('leaves out other weeks, breaks, and deleted sessions', () => {
    const buckets = weeklyBuckets(
      [
        log(2026, 10, 18, 12), // the Sunday before this week
        log(2026, 10, 26, 12), // the Monday after
        log(2026, 10, 21, 12, 0, { mode: 'ShortBreak' }),
        log(2026, 10, 21, 13, 0, { deletedAt: '2026-10-22T00:00:00Z' }),
      ],
      today,
    );
    expect(buckets.every((b) => b.pomodoros === 0)).toBe(true);
  });

  it('on a Sunday still shows the week that ends that day', () => {
    expect(weeklyBuckets([], '2026-10-25')[0]!.date).toBe('2026-10-19');
  });
});

describe('priorityBreakdown', () => {
  it('reports counts and shares that always add up to exactly 100', () => {
    const tasks = [
      task({ priorityCode: 'HIGH' }),
      task({ priorityCode: 'MEDIUM' }),
      task({ priorityCode: 'LOW' }),
    ];
    const shares = priorityBreakdown(tasks);
    expect(shares.map((s) => s.count)).toEqual([1, 1, 1]);
    expect(shares.reduce((sum, s) => sum + s.percent, 0)).toBe(100); // 34 + 33 + 33, not 33 x 3
  });

  it('keeps the sum at 100 for awkward splits', () => {
    for (const [h, m, l] of [[1, 2, 4], [5, 5, 5], [7, 0, 3], [1, 1, 5], [13, 8, 2]] as const) {
      const tasks = [
        ...Array.from({ length: h }, () => task({ priorityCode: 'HIGH' })),
        ...Array.from({ length: m }, () => task({ priorityCode: 'MEDIUM' })),
        ...Array.from({ length: l }, () => task({ priorityCode: 'LOW' })),
      ];
      expect(priorityBreakdown(tasks).reduce((sum, s) => sum + s.percent, 0), `${h}/${m}/${l}`).toBe(100);
    }
  });

  it('counts only non-archived, non-deleted tasks, in High, Medium, Low order', () => {
    const shares = priorityBreakdown([
      task({ priorityCode: 'HIGH' }),
      task({ priorityCode: 'HIGH', archived: true }),
      task({ priorityCode: 'LOW', deletedAt: '2026-10-01T00:00:00Z' }),
    ]);
    expect(shares.map((s) => [s.code, s.count, s.percent])).toEqual([
      ['HIGH', 1, 100],
      ['MEDIUM', 0, 0],
      ['LOW', 0, 0],
    ]);
  });

  it('gives zeros (not NaN) with no tasks', () => {
    expect(priorityBreakdown([]).map((s) => s.percent)).toEqual([0, 0, 0]);
  });
});

describe('streak', () => {
  const today = '2026-10-24';

  it('counts consecutive days ending today', () => {
    const s = streak([log(2026, 10, 24), log(2026, 10, 23), log(2026, 10, 22)], today);
    expect(s).toEqual({ days: 3, activeToday: true, atRisk: false });
  });

  it('keeps yesterday\'s streak alive but at risk until a session is completed today', () => {
    const s = streak([log(2026, 10, 23), log(2026, 10, 22)], today);
    expect(s).toEqual({ days: 2, activeToday: false, atRisk: true });
  });

  it('ends at a gap day', () => {
    expect(streak([log(2026, 10, 24), log(2026, 10, 22), log(2026, 10, 21)], today).days).toBe(1);
    expect(streak([log(2026, 10, 21)], today)).toEqual({ days: 0, activeToday: false, atRisk: false });
  });

  it('counts several sessions in one day as one day, and ignores breaks and deleted sessions', () => {
    const s = streak(
      [
        log(2026, 10, 24, 9),
        log(2026, 10, 24, 10),
        log(2026, 10, 23, 12, 0, { mode: 'ShortBreak' }),
        log(2026, 10, 23, 13, 0, { deletedAt: '2026-10-24T00:00:00Z' }),
      ],
      today,
    );
    expect(s.days).toBe(1);
  });

  it('works across month and year boundaries', () => {
    const s = streak([log(2027, 1, 1), log(2026, 12, 31), log(2026, 12, 30)], '2027-01-01');
    expect(s.days).toBe(3);
  });

  it('is zero with no sessions', () => {
    expect(streak([], today)).toEqual({ days: 0, activeToday: false, atRisk: false });
  });
});

describe('trend (last 7 days vs the 7 before)', () => {
  const today = '2026-10-24'; // recent window: Oct 18 to Oct 24; previous: Oct 11 to Oct 17

  it('reports the difference in sessions and minutes', () => {
    const t = trend(
      [
        log(2026, 10, 24), log(2026, 10, 20), log(2026, 10, 18), // 3 recent (75 min)
        log(2026, 10, 17), log(2026, 10, 11, 12, 0, { durationMinutes: 50 }), // 2 previous (75 min)
      ],
      today,
    );
    expect(t).toEqual({ pomodoros: 1, minutes: 0, hasData: true });
  });

  it('shows a drop as a negative number', () => {
    expect(trend([log(2026, 10, 15), log(2026, 10, 14)], today)).toMatchObject({ pomodoros: -2, hasData: true });
  });

  it('has no data when both windows are empty (older activity does not count)', () => {
    expect(trend([log(2026, 9, 1)], today).hasData).toBe(false);
    expect(trend([], today)).toEqual({ pomodoros: 0, minutes: 0, hasData: false });
  });
});
