import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { vi } from 'vitest';
import { AudioService } from './audio.service';
import { PomodoroLogService } from './pomodoro-log.service';
import { TaskService } from './task.service';
import { TimerService, sanitizeSettings } from './timer.service';

const USER = 'user-1';
const MIN = 60_000;

function setup(options: { keepStorage?: boolean } = {}) {
  if (!options.keepStorage) localStorage.clear();
  localStorage.setItem('aether-user', JSON.stringify({ id: USER, email: 'a@b.co', name: 'Ada', role: 'user' }));

  const audio = { unlock: vi.fn().mockResolvedValue(undefined), chime: vi.fn().mockResolvedValue(true) };
  const logs = { add: vi.fn().mockResolvedValue(undefined), todayCount: () => 0 };
  const tasks = {
    markStarted: vi.fn().mockResolvedValue(undefined),
    addPomodoro: vi.fn().mockResolvedValue(undefined),
    byId: vi.fn().mockReturnValue(undefined),
  };

  TestBed.resetTestingModule();
  TestBed.configureTestingModule({
    providers: [
      provideHttpClient(),
      provideHttpClientTesting(),
      provideRouter([]),
      { provide: AudioService, useValue: audio },
      { provide: PomodoroLogService, useValue: logs },
      { provide: TaskService, useValue: tasks },
    ],
  });
  const timer = TestBed.inject(TimerService);
  TestBed.tick(); // run the user-switch effect
  return { timer, audio, logs, tasks };
}

/** Advance the (fake) clock and let the async completion path settle. */
async function advance(ms: number) {
  vi.advanceTimersByTime(ms);
  await Promise.resolve();
  await Promise.resolve();
}

describe('TimerService', () => {
  beforeEach(() => {
    // Only the clock and intervals are faked, so IndexedDB-free promise code still runs normally.
    vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval', 'setTimeout', 'clearTimeout'] });
    vi.setSystemTime(new Date('2026-10-24T09:00:00'));
    document.title = 'Aether';
  });
  afterEach(() => vi.useRealTimers());

  it('starts idle on a full 25:00 Focus interval', () => {
    const { timer } = setup();
    expect(timer.mode()).toBe('Focus');
    expect(timer.isRunning()).toBe(false);
    expect(timer.formatted()).toBe('25:00');
    expect(timer.progress()).toBe(0);
  });

  it('counts down from the clock and shows the countdown in the tab title', async () => {
    const { timer } = setup();
    await timer.start();
    await advance(10_000);
    expect(timer.formatted()).toBe('24:50');
    expect(document.title).toBe('(24:50) Aether');
    timer.pause();
    expect(document.title).toBe('Aether');
  });

  it('pause keeps the remaining time and resume continues from it', async () => {
    const { timer } = setup();
    await timer.start();
    await advance(60_000);
    timer.pause();
    expect(timer.formatted()).toBe('24:00');
    await advance(5 * MIN); // time passes while paused
    expect(timer.formatted()).toBe('24:00');
    await timer.start();
    await advance(30_000);
    expect(timer.formatted()).toBe('23:30');
  });

  it('does not drift when the tab is throttled: one late tick catches up with the real clock', async () => {
    const { timer } = setup();
    await timer.start();
    // A background tab fires a single tick five minutes later instead of ~1200 ticks.
    vi.setSystemTime(Date.now() + 5 * MIN);
    await advance(250);
    expect(timer.formatted()).toBe('20:00');
  });

  it('completing Focus logs it, credits the bound task, chimes, and moves to a Short Break without auto-starting', async () => {
    const { timer, logs, tasks, audio } = setup();
    timer.bindTask('task-1');
    await timer.start();
    expect(tasks.markStarted).toHaveBeenCalledWith('task-1');

    await advance(25 * MIN + 500);
    expect(logs.add).toHaveBeenCalledWith({ taskId: 'task-1', durationMinutes: 25, mode: 'Focus' });
    expect(tasks.addPomodoro).toHaveBeenCalledWith('task-1');
    expect(audio.chime).toHaveBeenCalledTimes(1);
    expect(timer.mode()).toBe('ShortBreak');
    expect(timer.isRunning()).toBe(false);
    expect(timer.formatted()).toBe('05:00');
    expect(timer.cycle()).toBe(1);
  });

  it('does not touch tasks for a standalone session, and a finished break returns to Focus', async () => {
    const { timer, logs, tasks } = setup();
    await timer.start();
    expect(tasks.markStarted).not.toHaveBeenCalled();
    await advance(25 * MIN + 500);
    expect(logs.add).toHaveBeenCalledWith({ taskId: null, durationMinutes: 25, mode: 'Focus' });
    expect(tasks.addPomodoro).not.toHaveBeenCalled();

    await timer.start();
    await advance(5 * MIN + 500);
    expect(timer.mode()).toBe('Focus');
    expect(logs.add).toHaveBeenCalledTimes(1); // breaks are not logged
  });

  it('takes a Long Break after every 4th Focus, then the cycle restarts', async () => {
    const { timer } = setup();
    const modes: string[] = [];
    for (let i = 0; i < 4; i++) {
      await timer.start();
      await advance(25 * MIN + 500);
      modes.push(timer.mode());
      if (i < 3) {
        await timer.start();
        await advance(5 * MIN + 500); // finish the short break
      }
    }
    expect(modes).toEqual(['ShortBreak', 'ShortBreak', 'ShortBreak', 'LongBreak']);
    expect(timer.formatted()).toBe('15:00');

    await timer.start();
    await advance(15 * MIN + 500);
    expect(timer.mode()).toBe('Focus');
    expect(timer.cycle()).toBe(0);
  });

  it('skip and reset never credit a Pomodoro', async () => {
    const { timer, logs } = setup();
    await timer.start();
    await advance(10 * MIN);
    timer.skip();
    expect(timer.mode()).toBe('ShortBreak');
    expect(timer.isRunning()).toBe(false);

    timer.skip();
    expect(timer.mode()).toBe('Focus');
    await timer.start();
    await advance(MIN);
    timer.reset();
    expect(timer.formatted()).toBe('25:00');
    expect(logs.add).not.toHaveBeenCalled();
  });

  it('muting suppresses the chime but still completes', async () => {
    const { timer, audio } = setup();
    timer.updateSettings({ muted: true });
    await timer.start();
    await advance(25 * MIN + 500);
    expect(audio.chime).not.toHaveBeenCalled();
    expect(timer.mode()).toBe('ShortBreak');
  });

  it('clamps settings and applies a new length to an idle, untouched interval', () => {
    const { timer } = setup();
    timer.updateSettings({ focusMinutes: 50, shortBreakMinutes: 999, dailyGoal: 0 });
    expect(timer.settings()).toMatchObject({ focusMinutes: 50, shortBreakMinutes: 30, dailyGoal: 1 });
    expect(timer.formatted()).toBe('50:00');
    expect(sanitizeSettings({ focusMinutes: Number.NaN }).focusMinutes).toBe(25);
  });

  it('persists settings and a running timer across a reload', async () => {
    const first = setup();
    first.timer.updateSettings({ focusMinutes: 30, muted: true });
    first.timer.bindTask('task-9');
    await first.timer.start();
    await advance(5 * MIN);

    const reloaded = setup({ keepStorage: true });
    expect(reloaded.timer.settings()).toMatchObject({ focusMinutes: 30, muted: true });
    expect(reloaded.timer.isRunning()).toBe(true);
    expect(reloaded.timer.boundTaskId()).toBe('task-9');
    expect(reloaded.timer.formatted()).toBe('25:00');
  });

  it('credits an interval that ended while closed exactly once', async () => {
    const first = setup();
    first.timer.bindTask('task-2');
    await first.timer.start();

    vi.setSystemTime(Date.now() + 40 * MIN); // closed for 40 minutes
    const reopened = setup({ keepStorage: true });
    await advance(0);
    expect(reopened.logs.add).toHaveBeenCalledTimes(1);
    expect(reopened.tasks.addPomodoro).toHaveBeenCalledWith('task-2');
    expect(reopened.audio.chime).not.toHaveBeenCalled(); // quiet on reopen
    expect(reopened.timer.mode()).toBe('ShortBreak');

    const again = setup({ keepStorage: true });
    await advance(0);
    expect(again.logs.add).not.toHaveBeenCalled();
    expect(again.timer.mode()).toBe('ShortBreak');
  });

  it('another tab that already finished the interval wins: no double credit', async () => {
    const { timer, logs } = setup();
    await timer.start();
    // Simulate tab B completing the interval and saving the result just before our tick fires.
    localStorage.setItem(
      `aether-timer:${USER}`,
      JSON.stringify({ mode: 'ShortBreak', endsAt: null, pausedMs: 5 * MIN, boundTaskId: null, cycle: 1 }),
    );
    await advance(25 * MIN + 500);
    expect(logs.add).not.toHaveBeenCalled();
    expect(timer.mode()).toBe('ShortBreak');
    expect(timer.isRunning()).toBe(false);
  });

  it('keeps separate timer state for each user', async () => {
    const { timer } = setup();
    timer.updateSettings({ focusMinutes: 40 });
    expect(localStorage.getItem(`aether-timer-settings:${USER}`)).toContain('40');
    expect(localStorage.getItem('aether-timer-settings:someone-else')).toBeNull();
  });
});
