import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject } from '@angular/core';
import { PageHeaderComponent } from '../../components/page-header.component';
import { AnalyticsService } from '../../services/analytics.service';
import { KpiCardComponent } from './kpi-card.component';
import { PriorityDistributionComponent } from './priority-distribution.component';
import { StreakCardComponent } from './streak-card.component';
import { WeeklyActivityChartComponent } from './weekly-activity-chart.component';

@Component({
  selector: 'app-dashboard',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [PageHeaderComponent, KpiCardComponent, WeeklyActivityChartComponent, PriorityDistributionComponent, StreakCardComponent],
  template: `
    <app-page-header title="Dashboard" subtitle="Your workspace and analytics at a glance" />

    <section aria-labelledby="kpi-heading" class="mb-4 md:mb-6">
      <h2 id="kpi-heading" class="sr-only">Key metrics</h2>
      <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <app-kpi-card
          label="Completed Pomodoros"
          icon="timer"
          accent="celeste"
          [value]="'' + stats.totals().pomodoros"
          caption="Focus sessions, all time"
          [trend]="stats.trend().hasData ? stats.trend().pomodoros : null"
          trendUnit=""
        />
        <app-kpi-card
          label="Total focus time"
          icon="clock"
          accent="gold"
          [value]="stats.totals().focusHours + ' h'"
          [caption]="stats.totals().focusMinutes + ' minutes logged'"
          [trend]="stats.trend().hasData ? stats.trend().minutes : null"
          trendUnit="min"
        />
        <app-kpi-card
          label="Completion rate"
          icon="check"
          accent="green"
          [value]="rateText()"
          [caption]="rateCaption()"
        />
        <app-kpi-card
          label="Notes"
          icon="notepad"
          accent="neutral"
          [value]="'' + stats.notesCount()"
          [caption]="stats.notesCount() === 1 ? 'Note written' : 'Notes written'"
        />
      </div>
    </section>

    <div class="mb-4 grid gap-4 md:mb-6 lg:grid-cols-4">
      <app-weekly-activity-chart class="lg:col-span-3" [buckets]="stats.week()" [today]="stats.today()" [peakDate]="stats.peakDate()" />
      <app-streak-card [streak]="stats.streak()" />
    </div>

    <app-priority-distribution [shares]="stats.priority()" [total]="stats.priorityTotal()" />
  `,
})
export class DashboardComponent {
  protected readonly stats = inject(AnalyticsService);

  protected readonly rateText = computed(() => {
    const rate = this.stats.completionRate();
    return rate === null ? '—' : `${rate}%`;
  });

  protected readonly rateCaption = computed(() => {
    const c = this.stats.taskCounts();
    return c.total === 0 ? 'Add tasks to see your progress' : `${c.done} of ${c.total} tasks done`;
  });

  constructor() {
    // Roll the week over at midnight if the page stays open.
    const timer = setInterval(() => this.stats.refreshToday(), 60_000);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));
    this.stats.refreshToday();
  }
}
