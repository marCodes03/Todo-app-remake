import { signal } from '@angular/core';

export type SaveStatus = 'saved' | 'dirty' | 'saving' | 'error';

/**
 * Debounced saving that cannot lose the last edit: `schedule` coalesces rapid changes into one write after a
 * quiet period, `flush` writes immediately (call it on blur, route change, tab hide and page unload), and
 * writes never overlap or run out of order.
 */
export class Autosaver<T> {
  readonly status = signal<SaveStatus>('saved');

  private pending: { value: T } | null = null;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private chain: Promise<void> = Promise.resolve();

  constructor(
    private readonly save: (value: T) => Promise<void>,
    private readonly delayMs = 300,
  ) {}

  get hasPending(): boolean {
    return this.pending !== null;
  }

  schedule(value: T): void {
    this.pending = { value };
    this.status.set('dirty');
    this.clearTimer();
    this.timer = setTimeout(() => void this.flush(), this.delayMs);
  }

  /** Writes any pending value now and resolves once everything queued so far has finished. */
  flush(): Promise<void> {
    this.clearTimer();
    const job = this.pending;
    if (job) {
      this.pending = null;
      this.status.set('saving');
      this.chain = this.chain
        .then(() => this.save(job.value))
        .then(() => {
          if (!this.pending) this.status.set('saved');
        })
        .catch(() => {
          // Keep the unsaved value so the next flush retries it, unless something newer was queued.
          this.pending ??= job;
          this.status.set('error');
        });
    }
    return this.chain;
  }

  /** Drops pending work without saving (for example when the note was deleted). */
  cancel(): void {
    this.clearTimer();
    this.pending = null;
    this.status.set('saved');
  }

  private clearTimer(): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
  }
}
