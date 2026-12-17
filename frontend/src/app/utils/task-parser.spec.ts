import { parseTaskText } from './task-parser';

/** Thursday 29 October 2026, 10:00 local time. */
const NOW = new Date(2026, 9, 29, 10, 0);
const parse = (s: string, now: Date = NOW) => parseTaskText(s, now);
const dateOf = (s: string) => parse(s).dueDate;

describe('parseTaskText: the examples that matter', () => {
  it('"tomorrow 3 pomodoros high priority"', () => {
    expect(parse('Add task Write API tests tomorrow 3 pomodoros high priority')).toEqual({
      title: 'Write API tests',
      priorityCode: 'HIGH',
      estimatedPomodoros: 3,
      dueDate: '2026-10-30',
      dueTime: null,
      dateStatus: 'parsed',
    });
  });

  it('a weekday, a time, priority and an estimate in one sentence', () => {
    expect(parse('remind me to send the quarterly report next Friday at 3pm, urgent, about 3 pomodoros')).toEqual({
      title: 'Send the quarterly report',
      priorityCode: 'HIGH',
      estimatedPomodoros: 3,
      dueDate: '2026-11-06', // the Friday of next week
      dueTime: '15:00',
      dateStatus: 'parsed',
    });
  });

  it('plain text stays a plain, undated Medium task with the default estimate', () => {
    expect(parse('Buy milk')).toEqual({
      title: 'Buy milk',
      priorityCode: 'MEDIUM',
      estimatedPomodoros: 2,
      dueDate: null,
      dueTime: null,
      dateStatus: 'none',
    });
  });

  it('is not fooled by the old prototype behaviour of always answering "tomorrow"', () => {
    expect(dateOf('Pay rent today')).toBe('2026-10-29');
    expect(dateOf('Pay rent on friday')).toBe('2026-10-30');
    expect(dateOf('Pay rent in 2 weeks')).toBe('2026-11-12');
    expect(dateOf('Pay rent')).toBeNull();
  });
});

describe('relative dates', () => {
  it.each([
    ['today', '2026-10-29'],
    ['tonight', '2026-10-29'],
    ['tomorrow', '2026-10-30'],
    ['tmrw', '2026-10-30'],
    ['day after tomorrow', '2026-10-31'],
    ['in 3 days', '2026-11-01'],
    ['in a day', '2026-10-30'],
    ['in two weeks', '2026-11-12'],
    ['in 1 week', '2026-11-05'],
    ['in a month', '2026-11-29'],
    ['next week', '2026-11-02'],
    ['this weekend', '2026-10-31'],
  ])('"%s" -> %s', (phrase, expected) => {
    expect(dateOf(`Do the thing ${phrase}`)).toBe(expected);
    expect(parse(`Do the thing ${phrase}`).title).toBe('Do the thing');
  });
});

describe('weekday names', () => {
  it('means the next occurrence; the same weekday means a week from today', () => {
    expect(dateOf('call Sam friday')).toBe('2026-10-30'); // tomorrow
    expect(dateOf('call Sam saturday')).toBe('2026-10-31');
    expect(dateOf('call Sam monday')).toBe('2026-11-02');
    expect(dateOf('call Sam thursday')).toBe('2026-11-05'); // today is Thursday
    expect(dateOf('call Sam this friday')).toBe('2026-10-30');
    expect(dateOf('call Sam on Wednesday')).toBe('2026-11-04');
  });

  it('"next <weekday>" is that weekday in the following Monday-to-Sunday week', () => {
    expect(dateOf('call Sam next monday')).toBe('2026-11-02');
    expect(dateOf('call Sam next friday')).toBe('2026-11-06');
    expect(dateOf('call Sam next sunday')).toBe('2026-11-08');
  });

  it('short names only count after a word that signals a date', () => {
    expect(dateOf('call Sam by fri')).toBe('2026-10-30');
    expect(dateOf('call Sam on wed')).toBe('2026-11-04');
    expect(dateOf('call Sam next tues')).toBe('2026-11-03');
    const cream = parse('buy sun cream');
    expect(cream.dueDate).toBeNull();
    expect(cream.title).toBe('Buy sun cream');
    expect(dateOf('book mon amie dinner')).toBeNull();
  });

  it('works from every day of the week, including Sunday', () => {
    const sunday = new Date(2026, 9, 25, 9, 0);
    expect(parse('x friday', sunday).dueDate).toBe('2026-10-30');
    expect(parse('x sunday', sunday).dueDate).toBe('2026-11-01');
    expect(parse('x next monday', sunday).dueDate).toBe('2026-10-26');
    expect(parse('x next week', sunday).dueDate).toBe('2026-10-26');
  });
});

describe('calendar dates', () => {
  it.each([
    ['Oct 30', '2026-10-30'],
    ['October 30th', '2026-10-30'],
    ['30 Oct', '2026-10-30'],
    ['30th of October', '2026-10-30'],
    ['Dec 25, 2026', '2026-12-25'],
    ['Dec 25 2027', '2027-12-25'],
    ['Nov 5', '2026-11-05'],
    ['2026-11-15', '2026-11-15'],
    ['10/31', '2026-10-31'],
    ['10/31/2026', '2026-10-31'],
    ['31/10', '2026-10-31'],
    ['12/25/27', '2027-12-25'],
  ])('"%s" -> %s', (phrase, expected) => {
    expect(dateOf(`File taxes ${phrase}`)).toBe(expected);
    expect(parse(`File taxes ${phrase}`).title).toBe('File taxes');
  });

  it('a date that has already passed this year means next year', () => {
    expect(dateOf('Renew passport Oct 5')).toBe('2027-10-05');
    expect(dateOf('Renew passport Oct 29')).toBe('2026-10-29'); // today still counts
    expect(parse('Plan trip Jan 2', new Date(2026, 11, 30)).dueDate).toBe('2027-01-02');
  });

  it('impossible dates leave the task undated and say so', () => {
    for (const s of ['Pay Feb 30', 'Pay 2026-02-31', 'Pay 13/45/2026', 'Pay Feb 29']) {
      const r = parse(s);
      expect(r.dueDate, s).toBeNull();
      expect(r.dateStatus, s).toBe('unclear');
    }
    expect(dateOf('Pay Feb 29 2028')).toBe('2028-02-29'); // a real leap day
  });
});

describe('times', () => {
  it.each([
    ['at 3pm', '15:00'],
    ['at 3:45 pm', '15:45'],
    ['3PM', '15:00'],
    ['at 9am', '09:00'],
    ['at 12pm', '12:00'],
    ['at 12am', '00:00'],
    ['at 15:30', '15:30'],
    ['at 08:05', '08:05'],
    ['at noon', '12:00'],
    ['at midnight', '00:00'],
  ])('"%s" -> %s', (phrase, expected) => {
    expect(parse(`Standup tomorrow ${phrase}`).dueTime).toBe(expected);
    expect(parse(`Standup tomorrow ${phrase}`).title).toBe('Standup');
  });

  it('rejects impossible times without losing the rest of the sentence', () => {
    expect(parse('Standup tomorrow at 13pm').dueTime).toBeNull();
    expect(parse('Standup tomorrow at 25:00').dueTime).toBeNull();
  });

  it('a time with no date means today, or tomorrow once that time has passed', () => {
    expect(parse('Call mom at 3pm')).toMatchObject({ dueDate: '2026-10-29', dueTime: '15:00', dateStatus: 'parsed' });
    expect(parse('Call mom at 9am')).toMatchObject({ dueDate: '2026-10-30', dueTime: '09:00' }); // it is 10:00 now
    expect(parse('Call mom at 10:00')).toMatchObject({ dueDate: '2026-10-30' }); // not strictly later
  });

  it('an explicit date wins over the time-only rule', () => {
    expect(parse('Call mom friday at 9am')).toMatchObject({ dueDate: '2026-10-30', dueTime: '09:00' });
  });
});

describe('priority and estimate', () => {
  it.each([
    ['urgent', 'HIGH'],
    ['asap', 'HIGH'],
    ['critical', 'HIGH'],
    ['high priority', 'HIGH'],
    ['priority high', 'HIGH'],
    ['top priority', 'HIGH'],
    ['low priority', 'LOW'],
    ['no rush', 'LOW'],
    ['not urgent', 'LOW'],
    ['medium priority', 'MEDIUM'],
  ])('"%s" -> %s', (phrase, expected) => {
    const r = parse(`Fix the build ${phrase}`);
    expect(r.priorityCode).toBe(expected);
    expect(r.title).toBe('Fix the build');
  });

  it.each([
    ['2 pomodoros', 2],
    ['1 pom', 1],
    ['x3 pomodoros', 3],
    ['three pomodoros', 3],
    ['pomodoros x 4', 4],
    ['25 poms', 20], // capped at the maximum
    ['0 poms', 1], // floored at the minimum
  ])('"%s" -> %s', (phrase, expected) => {
    const r = parse(`Write chapter ${phrase}`);
    expect(r.estimatedPomodoros).toBe(expected);
    expect(r.title).toBe('Write chapter');
  });

  it('numbers that are not estimates stay in the title', () => {
    expect(parse('Write chapter 3 with 2 pomodoros').title).toBe('Write chapter 3');
    expect(parse('Read 40 pages').estimatedPomodoros).toBe(2);
  });
});

describe('wording the parser cannot turn into a date', () => {
  it.each(['someday', 'sometime', 'eventually', 'soon', 'later', 'next month', 'this year', 'end of the month'])(
    '"%s" leaves the task undated and flagged, never guessed',
    (phrase) => {
      const r = parse(`Do taxes ${phrase}`);
      expect(r.dueDate).toBeNull();
      expect(r.dateStatus).toBe('unclear');
      expect(r.title).toBe('Do taxes');
    },
  );

  it('"someday" also means low priority', () => {
    expect(parse('Learn to paint someday').priorityCode).toBe('LOW');
  });
});

describe('leading phrases and title cleanup', () => {
  it.each([
    ['Add task buy milk', 'Buy milk'],
    ['add a task to buy milk', 'Buy milk'],
    ['Create a new task: buy milk', 'Buy milk'],
    ['please create task for buy milk', 'Buy milk'],
    ['Remind me to buy milk', 'Buy milk'],
    ['remind me about the dentist', 'The dentist'],
    ['schedule dentist appointment', 'Dentist appointment'],
    ['I need to buy milk', 'Buy milk'],
    ["don't forget to buy milk", 'Buy milk'],
    ['todo: buy milk', 'Buy milk'],
  ])('"%s" -> "%s"', (input, title) => {
    expect(parse(input).title).toBe(title);
  });

  it('removes dangling prepositions and punctuation left behind', () => {
    expect(parse('Buy milk and eggs by tomorrow').title).toBe('Buy milk and eggs');
    expect(parse('Call Sam on Friday at 3pm.').title).toBe('Call Sam');
    expect(parse('Review PR, tomorrow, urgent!').title).toBe('Review PR');
    expect(parse('  Ship it   in   3 days  ').title).toBe('Ship it');
  });

  it('keeps meaningful words that merely resemble keywords', () => {
    expect(parse('Review the urgent care policy').priorityCode).toBe('HIGH'); // the keyword is honoured...
    expect(parse('Review the urgent care policy').title).toBe('Review the care policy'); // ...and removed
    const site = parse('Read about Monday.com pricing');
    expect(site.title).toBe('Read about Monday.com pricing'); // a web address, not a weekday
    expect(site.dueDate).toBeNull();
    expect(parse('Ship it Friday.').dueDate).toBe('2026-10-30'); // but a sentence-ending period is fine
  });
});

describe('robustness', () => {
  it('always returns a usable task', () => {
    for (const s of ['', '   ', 'tomorrow', 'urgent', '3pm', '!!!', 'add task']) {
      const r = parse(s);
      expect(r.title.length, JSON.stringify(s)).toBeGreaterThan(0);
      expect(r.estimatedPomodoros).toBeGreaterThanOrEqual(1);
      expect(r.estimatedPomodoros).toBeLessThanOrEqual(20);
    }
    expect(parse('').title).toBe('New task');
    expect(parse('tomorrow')).toMatchObject({ title: 'New task', dueDate: '2026-10-30' });
  });

  it('keeps markup and odd characters as plain text', () => {
    expect(parse('<img src=x onerror=alert(1)> tomorrow').title).toBe('<img src=x onerror=alert(1)>');
    expect(parse('Café résumé 日本語 tomorrow').title).toBe('Café résumé 日本語');
  });

  it('handles very long input quickly', () => {
    const long = `${'word '.repeat(2000)}tomorrow at 3pm`;
    const start = Date.now();
    const r = parse(long);
    expect(Date.now() - start).toBeLessThan(500);
    expect(r.dueDate).toBe('2026-10-30');
    expect(r.dueTime).toBe('15:00');
  });

  it('only the first date in a sentence counts', () => {
    expect(dateOf('Move meeting from tomorrow to friday')).toBe('2026-10-30');
  });
});
