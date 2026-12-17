import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IconComponent } from '../components/icon.component';
import { TimerService } from '../services/timer.service';

/** The always-visible timer pill in the header: stays in sync with the Pomodoro page on every route. */
@Component({
  selector: 'app-mini-timer',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, IconComponent],
  host: { class: 'flex items-center gap-1 rounded-xl border border-card bg-surface py-1 pl-3 pr-1 shadow-soft-sm' },
  template: `
    <a routerLink="/pomodoro" class="flex min-w-0 items-center gap-2 rounded-lg" [attr.aria-label]="'Focus timer: ' + timer.formatted() + ', ' + timer.modeLabel() + '. Open timer page'">
      <span class="font-mono text-sm font-bold tabular-nums" [class.text-link]="timer.isRunning()">{{ timer.formatted() }}</span>
      <span class="badge hidden sm:inline-flex">{{ timer.modeLabel() }}</span>
      @if (timer.boundTask(); as t) {
        <span class="hidden max-w-32 truncate text-xs text-muted xl:block">{{ t.title }}</span>
      }
    </a>
    <button type="button" class="icon-btn h-8 w-8" [attr.aria-label]="timer.isRunning() ? 'Pause timer' : 'Start timer'" (click)="timer.toggle()">
      <app-icon [name]="timer.isRunning() ? 'pause' : 'play'" [size]="16" />
    </button>
  `,
})
export class MiniTimerComponent {
  protected readonly timer = inject(TimerService);
}
