import { test, expect, goTo } from '../../fixtures';
import { card, toast } from '../../fixtures/board';
import { addTodayTask, viewButton } from '../../fixtures/calendar';

const item = (page: import('@playwright/test').Page, title: string) => page.getByRole('button', { name: new RegExp(`^${title}, `) });
const drawer = (page: import('@playwright/test').Page) => page.locator('aside[role="dialog"]');

test.describe('SCH-US03 Act on a task from the calendar', () => {
  test.beforeEach(async ({ app }) => {
    await goTo(app, 'Schedule');
    await addTodayTask(app, 'Dentist');
  });

  test('SCH-US03-TC01 clicking an item opens its drawer', async ({ app }) => {
    await item(app, 'Dentist').click();
    await expect(drawer(app).getByRole('heading', { name: 'Dentist' })).toBeVisible();
  });

  test('SCH-US03-TC02 changing the due date moves the task to that day', async ({ app }) => {
    await item(app, 'Dentist').click();
    await drawer(app).getByRole('button', { name: 'Edit details' }).click();
    // The date picker renders a native <input type="date"> (id f-date) plus a custom popover; set the value directly.
    await drawer(app).locator('#f-date').evaluate((el: HTMLInputElement) => {
      const d = new Date();
      d.setDate(d.getDate() + 1);
      const p = (n: number) => String(n).padStart(2, '0');
      el.value = `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
      el.dispatchEvent(new Event('change', { bubbles: true }));
    });
    await drawer(app).getByRole('button', { name: 'Save changes' }).click();
    await drawer(app).getByRole('button', { name: 'Close' }).click();

    await expect(item(app, 'Dentist')).toHaveCount(0);
    await app.getByRole('button', { name: 'Next' }).click();
    await expect(item(app, 'Dentist')).toBeVisible();
  });

  test('SCH-US03-TC03 clearing the date removes it from the calendar but not the board', async ({ app }) => {
    await item(app, 'Dentist').click();
    await drawer(app).getByRole('button', { name: 'Edit details' }).click();
    await drawer(app).locator('#f-date').evaluate((el: HTMLInputElement) => {
      el.value = '';
      el.dispatchEvent(new Event('change', { bubbles: true }));
    });
    await drawer(app).getByRole('button', { name: 'Save changes' }).click();
    await drawer(app).getByRole('button', { name: 'Close' }).click();
    await expect(item(app, 'Dentist')).toHaveCount(0);
    await goTo(app, 'Kanban Tasks');
    await expect(card(app, 'Dentist')).toBeVisible();
  });

  test('SCH-US03-TC04 delete and undo from the calendar', async ({ app }) => {
    await item(app, 'Dentist').click();
    await drawer(app).getByRole('button', { name: 'Delete' }).click();
    await app.getByRole('dialog', { name: 'Delete this task?' }).getByRole('button', { name: 'Delete' }).click();
    await expect(item(app, 'Dentist')).toHaveCount(0);
    await toast(app, 'Task deleted').getByRole('button', { name: 'Undo' }).click();
    await expect(item(app, 'Dentist')).toBeVisible();
  });

  test('SCH-US03-TC05 the header search filters calendar items', async ({ app }) => {
    await addTodayTask(app, 'Haircut');
    await app.getByRole('searchbox', { name: 'Search tasks and notes' }).fill('hair');
    await expect(item(app, 'Haircut')).toBeVisible();
    await expect(item(app, 'Dentist')).toHaveCount(0);
    await expect(app.getByText('Filtering by “hair”.')).toBeVisible();
    await app.getByRole('button', { name: 'Clear', exact: true }).click();
    await expect(item(app, 'Dentist')).toBeVisible();
  });

  test('SCH-US03-TC06 Escape closes the drawer and refocuses the item', async ({ app }) => {
    await viewButton(app, 'Day').click();
    await item(app, 'Dentist').click();
    await app.keyboard.press('Escape');
    await expect(drawer(app)).toBeHidden();
    await expect(item(app, 'Dentist')).toBeFocused();
  });
});
