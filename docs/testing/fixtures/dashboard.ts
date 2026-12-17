import type { Locator, Page } from '@playwright/test';
import { goTo } from './index';
import { setSetting, startPause, finishInterval } from './timer';

type Kpi = 'Completed Pomodoros' | 'Total focus time' | 'Completion rate' | 'Notes';

/** A KPI card by its heading. */
export const kpi = (page: Page, label: Kpi): Locator => page.locator('app-kpi-card').filter({ has: page.getByRole('heading', { name: label }) });

export const weekCard = (page: Page): Locator => page.locator('app-weekly-activity-chart');
export const streakCard = (page: Page): Locator => page.locator('app-streak-card');
export const priorityCard = (page: Page): Locator => page.locator('app-priority-distribution');

/**
 * Completes `count` one-minute Focus sessions on the Focus Timer page, then opens the Dashboard.
 * Requires `useFakeClock(page)` to have been called first.
 */
export async function logFocusSessions(page: Page, count: number): Promise<void> {
  await goTo(page, 'Focus Timer');
  await setSetting(page, 'Focus (min)', 1);
  await setSetting(page, 'Short break (min)', 1);
  for (let i = 0; i < count; i++) {
    await startPause(page).click(); // Focus
    await finishInterval(page, 61_000);
    if (i < count - 1) {
      await startPause(page).click(); // the break that follows
      await finishInterval(page, 61_000);
    }
  }
  await goTo(page, 'Dashboard');
}
