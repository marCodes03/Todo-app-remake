import { PriorityCode } from '../models/task.models';
import { addDays, isValidDateString, toDateString } from './dates';
import { addMonths, nextMonday, startOfWeek, weekdayIndex } from './calendar-dates';

/**
 * Turns a sentence like "remind me to send the report next Friday at 3pm, urgent, 3 pomodoros" into task fields.
 * Pure and deterministic (the clock is passed in). Dates follow these rules:
 *  - a weekday name means its next occurrence after today (the same weekday means a week from today);
 *    "next <weekday>" means that weekday in the following Monday-to-Sunday week;
 *  - a time with no date means today, or tomorrow if that time has already passed;
 *  - wording like "someday" or "next month" is recognised but cannot be turned into a date, so the task is
 *    left undated and `dateStatus` says so, instead of guessing.
 */

export type DateStatus = 'none' | 'parsed' | 'unclear';

export interface ParsedTask {
  title: string;
  priorityCode: PriorityCode;
  estimatedPomodoros: number;
  dueDate: string | null;
  dueTime: string | null;
  dateStatus: DateStatus;
}

const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
const MONTH_PATTERN = '(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)';
const WEEKDAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
const NUMBER_WORDS: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };

const monthIndex = (name: string) => MONTHS.findIndex((m) => m.startsWith(name.toLowerCase().slice(0, 3)));
const weekdayOf = (name: string) => WEEKDAYS.findIndex((w) => w.startsWith(name.toLowerCase().slice(0, 3)));
const pad = (n: number) => String(n).padStart(2, '0');

/** Removes the first match of `re` from `text`, returning the match and the remaining text. */
function take(text: string, re: RegExp): { match: RegExpMatchArray | null; rest: string } {
  const match = text.match(re);
  if (!match || match.index === undefined) return { match: null, rest: text };
  return { match, rest: `${text.slice(0, match.index)} ${text.slice(match.index + match[0].length)}` };
}

function buildDate(year: number, month: number, day: number): string | null {
  const iso = `${year}-${pad(month)}-${pad(day)}`;
  return isValidDateString(iso) ? iso : null;
}

/** A month/day without a year means the next time that date comes around. */
function upcoming(month: number, day: number, today: string): string | null {
  const year = Number(today.slice(0, 4));
  const thisYear = buildDate(year, month, day);
  if (thisYear && thisYear >= today) return thisYear;
  return buildDate(year + 1, month, day);
}

// ----------------------------------------------------------------------------------------------- priority
function extractPriority(text: string): { priority: PriorityCode; rest: string } {
  let rest = text;
  // Low is checked first so "not urgent" is not mistaken for "urgent".
  const low = take(rest, /\b(?:low[- ]priority|priority[: ]+low|no rush|not urgent|when(?:ever)? (?:i|you) can)\b/i);
  if (low.match) return { priority: 'LOW', rest: low.rest };
  const high = take(rest, /\b(?:high[- ]priority|priority[: ]+high|urgent(?:ly)?|critical(?:ly)?|asap|top priority)\b/i);
  if (high.match) return { priority: 'HIGH', rest: high.rest };
  const medium = take(rest, /\b(?:medium|normal)[- ]priority\b|\bpriority[: ]+(?:medium|normal)\b/i);
  rest = medium.rest;
  // "Someday" means low priority, but the word stays in the text so the date step can flag the task as undated.
  if (!medium.match && /\bsome ?day\b/i.test(rest)) return { priority: 'LOW', rest };
  return { priority: 'MEDIUM', rest };
}

// ----------------------------------------------------------------------------------------------- pomodoros
function extractPomodoros(text: string): { count: number | null; rest: string } {
  const digits = take(text, /\b(?:x\s*)?(\d{1,2})\s*(?:x\s*)?(?:pomodoros?|poms?|pomos?)\b/i);
  if (digits.match) return { count: Math.min(20, Math.max(1, Number(digits.match[1]))), rest: digits.rest };
  const words = take(text, /\b(one|two|three|four|five|six|seven|eight|nine|ten)\s+(?:pomodoros?|poms?|pomos?)\b/i);
  if (words.match) return { count: NUMBER_WORDS[words.match[1]!.toLowerCase()]!, rest: words.rest };
  const timesN = take(text, /\b(?:pomodoros?|poms?)\s*(?:x|×|:)\s*(\d{1,2})\b/i);
  if (timesN.match) return { count: Math.min(20, Math.max(1, Number(timesN.match[1]))), rest: timesN.rest };
  return { count: null, rest: text };
}

// ----------------------------------------------------------------------------------------------- time
function extractTime(text: string): { time: string | null; rest: string } {
  const meridiem = take(text, /\b(?:at\s+|by\s+|around\s+)?(\d{1,2})(?::([0-5]\d))?\s*(a\.?m\.?|p\.?m\.?)(?=\W|$)/i);
  if (meridiem.match) {
    let hour = Number(meridiem.match[1]);
    if (hour >= 1 && hour <= 12) {
      const pm = meridiem.match[3]!.toLowerCase().startsWith('p');
      if (hour === 12) hour = pm ? 12 : 0;
      else if (pm) hour += 12;
      return { time: `${pad(hour)}:${meridiem.match[2] ?? '00'}`, rest: meridiem.rest };
    }
  }
  const twentyFour = take(text, /\b(?:at\s+|by\s+|around\s+)?([01]?\d|2[0-3]):([0-5]\d)\b/);
  if (twentyFour.match) return { time: `${pad(Number(twentyFour.match[1]))}:${twentyFour.match[2]}`, rest: twentyFour.rest };
  const noon = take(text, /\b(?:at\s+)?noon\b/i);
  if (noon.match) return { time: '12:00', rest: noon.rest };
  const midnight = take(text, /\b(?:at\s+)?midnight\b/i);
  if (midnight.match) return { time: '00:00', rest: midnight.rest };
  return { time: null, rest: text };
}

// ----------------------------------------------------------------------------------------------- date
function extractDate(text: string, today: string): { date: string | null; status: DateStatus; rest: string } {
  let r = take(text, /\b(\d{4})-(\d{2})-(\d{2})\b/);
  if (r.match) {
    const iso = buildDate(Number(r.match[1]), Number(r.match[2]), Number(r.match[3]));
    return iso ? { date: iso, status: 'parsed', rest: r.rest } : { date: null, status: 'unclear', rest: r.rest };
  }

  // 10/30, 10/30/2026, or 30/10 when the first number cannot be a month.
  r = take(text, /\b(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/);
  if (r.match) {
    let [a, b] = [Number(r.match[1]), Number(r.match[2])];
    if (a > 12) [a, b] = [b, a];
    const yearText = r.match[3];
    const year = yearText ? (yearText.length === 2 ? 2000 + Number(yearText) : Number(yearText)) : null;
    const iso = year ? buildDate(year, a, b) : upcoming(a, b, today);
    return iso ? { date: iso, status: 'parsed', rest: r.rest } : { date: null, status: 'unclear', rest: r.rest };
  }

  // "Oct 30", "October 30th, 2026"
  r = take(text, new RegExp(`\\b${MONTH_PATTERN}\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?(?:,?\\s*(\\d{4}))?\\b`, 'i'));
  if (!r.match) r = take(text, new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?${MONTH_PATTERN}\\.?(?:,?\\s*(\\d{4}))?\\b`, 'i'));
  if (r.match) {
    const [, first, second, yearText] = r.match;
    const monthWord = /^\d/.test(first!) ? second! : first!;
    const dayText = /^\d/.test(first!) ? first! : second!;
    const month = monthIndex(monthWord) + 1;
    const iso = yearText ? buildDate(Number(yearText), month, Number(dayText)) : upcoming(month, Number(dayText), today);
    return iso ? { date: iso, status: 'parsed', rest: r.rest } : { date: null, status: 'unclear', rest: r.rest };
  }

  r = take(text, /\bday after tomorrow\b/i);
  if (r.match) return { date: addDays(today, 2), status: 'parsed', rest: r.rest };
  r = take(text, /\b(?:tomorrow|tmrw|tmr)\b/i);
  if (r.match) return { date: addDays(today, 1), status: 'parsed', rest: r.rest };
  r = take(text, /\b(?:today|tonight|this evening|this afternoon|this morning)\b/i);
  if (r.match) return { date: today, status: 'parsed', rest: r.rest };

  r = take(text, /\bin\s+(\d{1,3}|a|an|one|two|three|four|five|six|seven|eight|nine|ten)\s+(day|week|month)s?\b/i);
  if (r.match) {
    const raw = r.match[1]!.toLowerCase();
    const n = /^\d/.test(raw) ? Number(raw) : raw === 'a' || raw === 'an' ? 1 : NUMBER_WORDS[raw]!;
    const unit = r.match[2]!.toLowerCase();
    const date = unit === 'day' ? addDays(today, n) : unit === 'week' ? addDays(today, 7 * n) : addMonths(today, n);
    return { date, status: 'parsed', rest: r.rest };
  }

  r = take(text, /\b(?:this|the coming|next)\s+weekend\b|\b(?:on\s+)?the\s+weekend\b/i);
  if (r.match) {
    const saturday = addDays(startOfWeek(today), 5);
    return { date: saturday >= today ? saturday : addDays(saturday, 7), status: 'parsed', rest: r.rest };
  }

  r = take(text, /\bnext\s+week\b/i);
  if (r.match) return { date: nextMonday(today), status: 'parsed', rest: r.rest };

  // Weekday names. Short forms ("fri") only count after a word that signals a date, so "sun cream" is safe.
  // (?!\.[a-z]) keeps names inside web addresses ("Monday.com") from counting as a date.
  r = take(text, /\b(?:(next|this|on|by|due|before|until)\s+)?(monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b(?!\.[a-z])/i);
  if (!r.match) r = take(text, /\b(next|this|on|by|due|before|until)\s+(mon|tues?|wed|thu(?:rs?)?|fri|sat|sun)\b(?!\.[a-z])/i);
  if (r.match) {
    const qualifier = r.match[1]?.toLowerCase();
    const target = weekdayOf(r.match[2]!);
    const date =
      qualifier === 'next'
        ? addDays(nextMonday(today), target)
        : addDays(today, ((target - weekdayIndex(today) + 7) % 7) || 7);
    return { date, status: 'parsed', rest: r.rest };
  }

  // Recognised but not convertible: say so instead of guessing.
  r = take(text, /\b(?:next|this)\s+(?:month|year)\b|\bend of (?:the )?(?:month|year|quarter)\b|\b(?:some ?day|sometime|eventually|soon|later)\b/i);
  if (r.match) return { date: null, status: 'unclear', rest: r.rest };

  return { date: null, status: 'none', rest: text };
}

// ----------------------------------------------------------------------------------------------- title
const LEADING_PHRASES = [
  /^\s*(?:please\s+)?(?:add|create|make|new)\s+(?:a\s+|an\s+)?(?:new\s+)?task\s*(?:to|for|called|named|about)?\s*[:,-]?\s*/i,
  /^\s*(?:please\s+)?remind\s+me\s+(?:to|about|of)\s+/i,
  /^\s*(?:please\s+)?schedule\s+(?:a\s+|an\s+)?(?:task\s+)?(?:to\s+)?/i,
  /^\s*(?:i\s+(?:need|have|want|must|should)\s+to|don'?t\s+forget\s+to|todo[: ]+)\s*/i,
];
const TRAILING_FILLER = /\s+(?:by|on|at|for|in|due|before|until|from|within|around|about|approx(?:imately)?|with|and|this|next|the)\s*$/i;

function tidyTitle(text: string): string {
  const EDGE = /^[\s,;:.!?\-–—]+|[\s,;:.!?\-–—]+$/g;
  let t = text.replace(/\s+/g, ' ').trim();
  // Separators left dangling where a phrase was removed ("Review PR, , !") collapse away.
  t = t.replace(/(?:\s*[,;:])+\s*(?=[!?.,;:]|$)/g, '').replace(EDGE, '');
  for (let i = 0; i < 3 && TRAILING_FILLER.test(t); i++) t = t.replace(TRAILING_FILLER, '').trim();
  t = t.replace(/\s+,/g, ',').replace(/,\s*,/g, ',').replace(/^(?:to|and)\s+/i, '');
  t = t.replace(EDGE, '');
  return t ? t.charAt(0).toUpperCase() + t.slice(1) : '';
}

export function parseTaskText(input: string, now: Date = new Date()): ParsedTask {
  const today = toDateString(now);
  let text = input.trim();
  for (const phrase of LEADING_PHRASES) text = text.replace(phrase, '');

  const priority = extractPriority(text);
  const poms = extractPomodoros(priority.rest);
  const date = extractDate(poms.rest, today);
  const time = extractTime(date.rest);

  let dueDate = date.date;
  let dateStatus = date.status;
  const dueTime = time.time;

  // "call Sam at 3pm" with no date: today, or tomorrow if that time has already gone by.
  if (!dueDate && dateStatus === 'none' && dueTime) {
    const nowTime = `${pad(now.getHours())}:${pad(now.getMinutes())}`;
    dueDate = dueTime > nowTime ? today : addDays(today, 1);
    dateStatus = 'parsed';
  }

  return {
    title: tidyTitle(time.rest) || 'New task',
    priorityCode: priority.priority,
    estimatedPomodoros: poms.count ?? 2,
    dueDate,
    dueTime: dueDate ? dueTime : null,
    dateStatus,
  };
}
