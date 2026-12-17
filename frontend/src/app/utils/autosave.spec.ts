import { vi } from 'vitest';
import { Autosaver } from './autosave';

describe('Autosaver', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('coalesces rapid edits into one write after the quiet period', async () => {
    const save = vi.fn().mockResolvedValue(undefined);
    const a = new Autosaver<string>(save, 300);
    a.schedule('a');
    vi.advanceTimersByTime(200);
    a.schedule('ab');
    vi.advanceTimersByTime(200);
    expect(save).not.toHaveBeenCalled();
    expect(a.status()).toBe('dirty');

    vi.advanceTimersByTime(100);
    await a.flush();
    expect(save).toHaveBeenCalledTimes(1);
    expect(save).toHaveBeenCalledWith('ab');
    expect(a.status()).toBe('saved');
  });

  it('flush writes immediately, so a pending edit is never lost when leaving', async () => {
    const save = vi.fn().mockResolvedValue(undefined);
    const a = new Autosaver<string>(save, 300);
    a.schedule('draft');
    expect(a.hasPending).toBe(true);
    await a.flush();
    expect(save).toHaveBeenCalledWith('draft');
    expect(a.hasPending).toBe(false);

    vi.advanceTimersByTime(1000); // the old timer must not write a second time
    expect(save).toHaveBeenCalledTimes(1);
  });

  it('flush with nothing pending is a no-op', async () => {
    const save = vi.fn().mockResolvedValue(undefined);
    const a = new Autosaver<string>(save);
    await a.flush();
    expect(save).not.toHaveBeenCalled();
    expect(a.status()).toBe('saved');
  });

  it('never overlaps writes and keeps them in order', async () => {
    const order: string[] = [];
    let running = 0;
    let maxRunning = 0;
    const save = vi.fn(async (v: string) => {
      running++;
      maxRunning = Math.max(maxRunning, running);
      await Promise.resolve();
      await Promise.resolve();
      order.push(v);
      running--;
    });
    const a = new Autosaver<string>(save, 300);
    a.schedule('one');
    const first = a.flush();
    a.schedule('two');
    const second = a.flush();
    await Promise.all([first, second]);
    expect(order).toEqual(['one', 'two']);
    expect(maxRunning).toBe(1);
  });

  it('reports an error and retries the unsaved value on the next flush', async () => {
    const save = vi.fn().mockRejectedValueOnce(new Error('disk full')).mockResolvedValue(undefined);
    const a = new Autosaver<string>(save, 300);
    a.schedule('precious');
    await a.flush();
    expect(a.status()).toBe('error');
    expect(a.hasPending).toBe(true);

    await a.flush();
    expect(save).toHaveBeenCalledTimes(2);
    expect(save).toHaveBeenLastCalledWith('precious');
    expect(a.status()).toBe('saved');
  });

  it('cancel drops pending work', async () => {
    const save = vi.fn().mockResolvedValue(undefined);
    const a = new Autosaver<string>(save, 300);
    a.schedule('x');
    a.cancel();
    vi.advanceTimersByTime(1000);
    await a.flush();
    expect(save).not.toHaveBeenCalled();
  });
});
