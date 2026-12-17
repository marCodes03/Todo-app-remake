import { test, expect } from '../../fixtures';
import { kpi } from '../../fixtures/dashboard';

test.describe('DASH-US01 KPI cards and zero states', () => {
  test('DASH-US01-TC01 the four cards are present', async ({ app }) => {
    for (const label of ['Completed Pomodoros', 'Total focus time', 'Completion rate', 'Notes'] as const) {
      await expect(kpi(app, label)).toBeVisible();
    }
  });

  test('DASH-US01-TC02 a new account shows helpful zero states', async ({ app }) => {
    await expect(kpi(app, 'Completed Pomodoros')).toContainText('0');
    await expect(kpi(app, 'Total focus time')).toContainText('0 h');
    await expect(kpi(app, 'Total focus time')).toContainText('0 minutes logged');
    await expect(kpi(app, 'Completion rate')).toContainText('—');
    await expect(kpi(app, 'Completion rate')).toContainText('Add tasks to see your progress');
    await expect(kpi(app, 'Notes')).toContainText('0');
    await expect(kpi(app, 'Notes')).toContainText('Notes written');
  });

  test('DASH-US01-TC03 no NaN or undefined leaks into the page', async ({ app }) => {
    await expect(kpi(app, 'Notes')).toBeVisible();
    const text = await app.locator('body').innerText();
    expect(text).not.toMatch(/NaN|undefined|null|Infinity/);
  });

  test('DASH-US01-TC04 heading structure', async ({ app }) => {
    await expect(app.getByRole('heading', { level: 1 })).toHaveCount(1);
    await expect(app.getByRole('heading', { level: 1 })).toHaveText('Dashboard');
    await expect(app.getByRole('heading', { level: 2, name: 'Key metrics' })).toHaveCount(1);
  });

  test('DASH-US01-TC05 no trend lines without data', async ({ app }) => {
    // Each card with no trend renders only a value and a caption.
    await expect(kpi(app, 'Completed Pomodoros').locator('p')).toHaveCount(2);
    await expect(kpi(app, 'Total focus time').locator('p')).toHaveCount(2);
  });

  test('DASH-US01-TC06 /analytics shows the dashboard', async ({ app }) => {
    await app.goto('/analytics');
    await expect(app).toHaveURL(/\/dashboard$/);
    await expect(kpi(app, 'Notes')).toBeVisible();
  });
});
