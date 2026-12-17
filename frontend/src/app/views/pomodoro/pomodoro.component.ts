import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { DialComponent } from '../../components/dial.component';
import { PageHeaderComponent } from '../../components/page-header.component';
import { IconComponent } from '../../components/icon.component';
import { PomodoroMode } from '../../models/task.models';
import { TaskService } from '../../services/task.service';
import { MODE_LABELS, SETTING_LIMITS, TimerService, TimerSettings } from '../../services/timer.service';

@Component({
  selector: 'app-pomodoro',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DialComponent, IconComponent, PageHeaderComponent],
  template: `
    <app-page-header title="Focus Timer" subtitle="Deep, time-boxed work" />

    <div class="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
      <section class="bento-card flex flex-col items-center gap-6 p-6 md:p-8" aria-labelledby="timer-heading">
        <h2 id="timer-heading" class="sr-only">Focus timer</h2>

        <div class="segmented" role="group" aria-label="Timer mode">
          @for (m of modes; track m.code) {
            <button type="button" [attr.aria-pressed]="timer.mode() === m.code" (click)="timer.setMode(m.code)">{{ m.label }}</button>
          }
        </div>

        <app-dial [progress]="timer.progress()" [size]="300" [stroke]="16">
          <span role="timer" aria-label="Time remaining" class="font-mono text-6xl font-bold tabular-nums tracking-tight">{{ timer.formatted() }}</span>
          <span class="mt-1 text-sm font-semibold text-muted">{{ timer.modeLabel() }}</span>
          @if (timer.boundTask(); as t) {
            <span class="mt-2 max-w-48 truncate text-xs text-muted">{{ t.title }}</span>
          }
        </app-dial>

        <div class="flex items-center gap-3">
          <button type="button" class="btn-ghost" aria-label="Reset timer" (click)="timer.reset()"><app-icon name="reset" [size]="18" /> Reset</button>
          <button type="button" class="btn-primary min-w-36 !py-3 text-base" (click)="timer.toggle()">
            <app-icon [name]="timer.isRunning() ? 'pause' : 'play'" [size]="20" /> {{ timer.isRunning() ? 'Pause' : 'Start' }}
          </button>
          <button type="button" class="btn-ghost" aria-label="Skip to next interval" (click)="timer.skip()"><app-icon name="skip" [size]="18" /> Skip</button>
        </div>

        <div class="w-full max-w-sm">
          <label class="field-label" for="bound-task">Working on</label>
          <select id="bound-task" class="field-input" [value]="timer.boundTaskId() ?? ''" (change)="bind($any($event.target).value)">
            <option value="">None (standalone focus)</option>
            @for (t of tasks.open(); track t.id) {
              <option [value]="t.id">{{ t.title }} ({{ t.completedPomodoros }}/{{ t.estimatedPomodoros }})</option>
            }
          </select>
          <p class="mt-1.5 text-xs text-muted">A finished Focus session adds one Pomodoro to the selected task.</p>
        </div>
      </section>

      <div class="flex flex-col gap-6">
        <section class="bento-card flex items-center gap-5 p-6" aria-labelledby="goal-heading">
          <app-dial [progress]="goalProgress()" [size]="96" [stroke]="10">
            <span class="font-mono text-xl font-bold">{{ timer.todayCount() }}</span>
          </app-dial>
          <div>
            <h2 id="goal-heading" class="font-display text-lg font-bold tracking-tight">Daily goal</h2>
            <p class="text-sm text-muted">{{ timer.todayCount() }} of {{ timer.settings().dailyGoal }} Focus sessions today</p>
            @if (timer.todayCount() >= timer.settings().dailyGoal) {
              <p class="mt-1 text-sm font-semibold">Goal reached. Nice work.</p>
            }
          </div>
        </section>

        <section class="bento-card p-6" aria-labelledby="settings-heading">
          <h2 id="settings-heading" class="font-display text-lg font-bold tracking-tight">Settings</h2>
          <div class="mt-4 grid grid-cols-2 gap-3">
            @for (f of fields; track f.key) {
              <div>
                <label class="field-label" [for]="'set-' + f.key">{{ f.label }}</label>
                <input
                  [id]="'set-' + f.key"
                  type="number"
                  class="field-input"
                  [min]="f.min"
                  [max]="f.max"
                  [value]="timer.settings()[f.key]"
                  (change)="setNumber(f.key, $any($event.target))"
                />
              </div>
            }
          </div>

          <div class="mt-4 flex items-center justify-between gap-3 rounded-xl border border-card bg-surface-inset px-3 py-2.5">
            <label for="set-muted" class="text-sm font-medium">Play a sound when time is up</label>
            <button
              id="set-muted"
              type="button"
              role="switch"
              class="check-box !h-6 !w-11 !rounded-full"
              [attr.aria-checked]="!timer.settings().muted"
              (click)="timer.updateSettings({ muted: !timer.settings().muted })"
            >
              <span class="block h-4 w-4 rounded-full bg-white shadow transition-transform" [class.translate-x-2.5]="!timer.settings().muted" [class.-translate-x-2.5]="timer.settings().muted"></span>
            </button>
          </div>

          @if (notificationState() === 'default') {
            <button type="button" class="btn-ghost mt-3 w-full" (click)="enableNotifications()"><app-icon name="bell" [size]="16" /> Enable desktop notifications</button>
          } @else if (notificationState() === 'denied') {
            <p class="mt-3 text-xs text-muted">Notifications are blocked in your browser settings.</p>
          }
        </section>
      </div>
    </div>

    <div class="sr-only" role="status" aria-live="polite">{{ completionMessage() }}</div>
  `,
})
export class PomodoroComponent {
  protected readonly timer = inject(TimerService);
  protected readonly tasks = inject(TaskService);

  protected readonly modes = (Object.keys(MODE_LABELS) as PomodoroMode[]).map((code) => ({ code, label: MODE_LABELS[code] }));

  protected readonly fields: { key: Exclude<keyof TimerSettings, 'muted'>; label: string; min: number; max: number }[] = [
    { key: 'focusMinutes', label: 'Focus (min)', ...SETTING_LIMITS.focusMinutes },
    { key: 'shortBreakMinutes', label: 'Short break (min)', ...SETTING_LIMITS.shortBreakMinutes },
    { key: 'longBreakMinutes', label: 'Long break (min)', ...SETTING_LIMITS.longBreakMinutes },
    { key: 'dailyGoal', label: 'Daily goal', ...SETTING_LIMITS.dailyGoal },
  ];

  protected readonly notificationState = signal<NotificationPermission | 'unsupported'>(
    typeof Notification === 'undefined' ? 'unsupported' : Notification.permission,
  );

  protected readonly goalProgress = computed(() => this.timer.todayCount() / this.timer.settings().dailyGoal);

  protected readonly completionMessage = computed(() => {
    const done = this.timer.lastCompleted();
    if (!done) return '';
    return done.mode === 'Focus' ? 'Focus session complete. Time for a break.' : 'Break over. Ready to focus?';
  });

  protected bind(id: string): void {
    this.timer.bindTask(id || null);
  }

  protected setNumber(key: Exclude<keyof TimerSettings, 'muted'>, input: HTMLInputElement): void {
    this.timer.updateSettings({ [key]: input.valueAsNumber });
    // Show the clamped value the service actually stored.
    input.value = String(this.timer.settings()[key]);
  }

  protected async enableNotifications(): Promise<void> {
    if (typeof Notification === 'undefined') return;
    this.notificationState.set(await Notification.requestPermission());
  }
}
