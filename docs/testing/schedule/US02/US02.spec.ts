import { test, expect, goTo } from '../../fixtures';
import { addTask, card } from '../../fixtures/board';
import { addTodayTask, monthCell, today, viewButton } from '../../fixtures/calendar';

const item = (page: import('@playwright/test').Page, title: string) => page.getByRole('button', { name: new RegExp(`^${title}, `) });

test.describe('SCH-US02 Schedule a task from a day', () => {
  test.beforeEach(async ({ app }) => {
    await goTo(app, 'Schedule');
  });

  test('SCH-US02-TC01 a task added from the Day view lands on that day', async ({ app }) => {
    await addTodayTask(app, 'Pay rent', { priority: 'High', time: '09:00' });
    await expect(item(app, 'Pay rent')).toBeVisible();
    await expect(app.getByText('1 task', { exact: true })).toBeVisible();
  });

  test('SCH-US02-TC02 the task shows in Week and Month too', async ({ app }) => {
    await addTodayTask(app, 'Visible everywhere');
    await viewButton(app, 'Week').click();
    await expect(item(app, 'Visible everywhere').first()).toBeVisible();
    await viewButton(app, 'Month').click();
    await expect(monthCell(app, await today(app))).toHaveAttribute('aria-label', /1 task$/);
    await expect(item(app, 'Visible everywhere').first()).toBeVisible();
  });

  test('SCH-US02-TC03 timed tasks sort by time; untimed are "All day"', async ({ app }) => {
    await addTodayTask(app, 'Evening call', { time: '18:00' });
    await addTodayTask(app, 'Morning run', { time: '08:00' });
    await addTodayTask(app, 'No time set');
    await expect(app.getByRole('heading', { name: 'All day' })).toBeVisible();
    await expect(app.getByRole('heading', { name: 'Scheduled' })).toBeVisible();
    const timedOrder = await app.locator('h3:has-text("Scheduled") + ul button').evaluateAll((els) => els.map((e) => e.getAttribute('aria-label')!.split(',')[0]));
    expect(timedOrder).toEqual(['Morning run', 'Evening call']);
  });

  test('SCH-US02-TC04 the scheduled task is the same one on the Kanban board', async ({ app }) => {
    await addTodayTask(app, 'Shared record');
    await goTo(app, 'Kanban Tasks');
    await expect(card(app, 'Shared record')).toBeVisible();
  });

  test('SCH-US02-TC05 tasks without a due date are not on the calendar', async ({ app }) => {
    await goTo(app, 'Kanban Tasks');
    await addTask(app, { title: 'Undated' });
    await goTo(app, 'Schedule');
    await viewButton(app, 'Day').click();
    await expect(item(app, 'Undated')).toHaveCount(0);
    await expect(app.getByText('Nothing scheduled').first()).toBeVisible();
  });

  test('SCH-US02-TC06 overdue applies to open tasks, not Done ones', async ({ app }) => {
    // 00:00 today is in the past unless the suite runs at exactly midnight UTC.
    await addTodayTask(app, 'Late open', { time: '00:00' });
    await expect(item(app, 'Late open')).toHaveAttribute('aria-label', /overdue/);
    await item(app, 'Late open').click();
    const dialog = app.locator('aside[role="dialog"]');
    await dialog.getByLabel('Status').selectOption({ label: 'Done' });
    await dialog.getByRole('button', { name: 'Close' }).click();
    await expect(item(app, 'Late open')).not.toHaveAttribute('aria-label', /overdue/);
    await expect(item(app, 'Late open')).toHaveAttribute('aria-label', /done/);
  });

  test('SCH-US02-TC07 an item\'s accessible name carries priority and time', async ({ app }) => {
    await addTodayTask(app, 'Pay rent', { priority: 'High', time: '09:00' });
    await expect(item(app, 'Pay rent')).toHaveAttribute('aria-label', /^Pay rent, High priority, at 09:00/);
  });

  test('SCH-US02-TC08 the day count pluralises', async ({ app }) => {
    await addTodayTask(app, 'One');
    await addTodayTask(app, 'Two');
    await expect(app.getByText('2 tasks', { exact: true })).toBeVisible();
  });
});
