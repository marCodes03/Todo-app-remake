import { relativeTime } from './relative-time';

describe('relativeTime', () => {
  const now = new Date('2026-10-24T12:00:00Z').getTime();
  const ago = (ms: number) => new Date(now - ms).toISOString();
  const MIN = 60_000;
  const HOUR = 60 * MIN;
  const DAY = 24 * HOUR;

  it('describes recent times in words', () => {
    expect(relativeTime(ago(10_000), now)).toBe('just now');
    expect(relativeTime(ago(5 * MIN), now)).toBe('5 min ago');
    expect(relativeTime(ago(59 * MIN), now)).toBe('59 min ago');
    expect(relativeTime(ago(3 * HOUR), now)).toBe('3 hr ago');
    expect(relativeTime(ago(DAY + HOUR), now)).toBe('yesterday');
    expect(relativeTime(ago(4 * DAY), now)).toBe('4 days ago');
  });

  it('falls back to a date after a week, and never goes negative for clock skew', () => {
    expect(relativeTime(ago(30 * DAY), now)).toMatch(/\w/);
    expect(relativeTime(ago(30 * DAY), now)).not.toContain('ago');
    expect(relativeTime(new Date(now + 5 * MIN).toISOString(), now)).toBe('just now');
  });

  it('returns an empty string for an invalid date', () => {
    expect(relativeTime('not a date', now)).toBe('');
  });
});
