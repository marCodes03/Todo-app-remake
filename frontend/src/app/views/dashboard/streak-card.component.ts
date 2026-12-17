import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IconComponent } from '../../components/icon.component';
import { Streak } from '../../utils/analytics-calc';

@Component({
  selector: 'app-streak-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent, RouterLink],
  host: { class: 'bento-card flex flex-col justify-between gap-4 p-5 md:p-6' },
  template: `
    <div class="flex items-start justify-between gap-3">
      <h3 class="font-display text-lg font-bold tracking-tight">Focus streak</h3>
      <span class="flex h-9 w-9 items-center justify-center rounded-xl bg-celeste text-ancient-forest shadow-soft-sm" aria-hidden="true">
        <app-icon name="target" [size]="18" />
      </span>
    </div>

    <div>
      <p class="font-mono text-5xl font-bold tracking-tight">
        {{ streak().days }}<span class="ml-2 text-base font-semibold text-muted">{{ streak().days === 1 ? 'day' : 'days' }}</span>
      </p>
      <p class="mt-2 text-sm text-muted" role="status">
        @if (streak().activeToday) {
          Today's session is done. Keep it going tomorrow.
        } @else if (streak().atRisk) {
          Complete a focus session today to keep your streak alive.
        } @else {
          Complete a focus session to start a streak.
        }
      </p>
    </div>

    @if (!streak().activeToday) {
      <a routerLink="/pomodoro" class="btn-ghost w-full">Start a focus session</a>
    }
  `,
})
export class StreakCardComponent {
  readonly streak = input.required<Streak>();
}
