import { test, expect } from '../../fixtures';
import { logFocusSessions, weekCard } from '../../fixtures/dashboard';
import { useFakeClock } from '../../fixtures/timer';

test.describe('DASH-US03 Weekly activity chart', () => {
  test('DASH-US03-TC01 seven daily bars are shown', async ({ app }) => {
    await expect(weekCard(app).getByRole('heading', { name: 'This week' })).toBeVisible();
    await expect(weekCard(app).getByRole('img')).toHaveCount(7);
  });

  test('DASH-US03-TC02 an empty week explains itself', async ({ app }) => {
    await expect(weekCard(app)).toContainText('Monday to Sunday');
    await expect(weekCard(app)).toContainText('No focus sessions this week yet.');
    await expect(weekCard(app).getByRole('link', { name: 'Start a focus session' })).toHaveAttribute('href', '/pomodoro');
  });

  test('DASH-US03-TC03 a session updates the summary', async ({ app }) => {
    await useFakeClock(app);
    await logFocusSessions(app, 1);
    await expect(weekCard(app)).toContainText(/1 Pomodoro · .* focus/);
    await expect(weekCard(app)).not.toContainText('No focus sessions this week yet.');
  });

  test('DASH-US03-TC04 today\'s bar is labelled and counted', async ({ app }) => {
    await useFakeClock(app);
    await logFocusSessions(app, 1);
    const todayBar = weekCard(app).getByRole('img', { name: /\(today\)/ });
    await expect(todayBar).toHaveCount(1);
    await expect(todayBar).toHaveAttribute('aria-label', /1 Pomodoro/);
    await expect(todayBar).toHaveAttribute('aria-label', /the busiest day/);
  });

  test('DASH-US03-TC05 the table alternative mirrors the chart', async ({ app }) => {
    const toggle = weekCard(app).getByRole('button', { name: 'View as table' });
    await toggle.click();
    await expect(weekCard(app).getByRole('button', { name: 'View as chart' })).toHaveAttribute('aria-pressed', 'true');
    const table = weekCard(app).getByRole('table', { name: 'Focus sessions per day this week' });
    await expect(table.getByRole('columnheader')).toHaveText(['Day', 'Pomodoros', 'Focus time']);
    await expect(table.locator('tbody tr')).toHaveCount(7);
    await weekCard(app).getByRole('button', { name: 'View as chart' }).click();
    await expect(weekCard(app).getByRole('img')).toHaveCount(7);
  });

  test('DASH-US03-TC06 the empty-state link opens the timer', async ({ app }) => {
    await weekCard(app).getByRole('link', { name: 'Start a focus session' }).click();
    await expect(app).toHaveURL(/\/pomodoro$/);
  });
});
