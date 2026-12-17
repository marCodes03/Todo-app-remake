import type { Locator, Page } from '@playwright/test';

/** Today as `YYYY-MM-DD` in the browser's time zone (the config pins it to UTC). */
export const today = (page: Page): Promise<string> =>
  page.evaluate(() => {
    const d = new Date();
    const p = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
  });

export const viewButton = (page: Page, view: 'Month' | 'Week' | 'Day'): Locator =>
  page.getByRole('group', { name: 'Calendar view' }).getByRole('button', { name: view, exact: true });

/** The visible period title (e.g. a month name), which is an aria-live heading. */
export const periodTitle = (page: Page): Locator => page.locator('h2[aria-live="polite"]');

export const monthCell = (page: Page, isoDate: string): Locator => page.locator(`[data-date="${isoDate}"]`);

/** Adds a task due today from the Day view (the due date is preset by the Day view's Add task button). */
export async function addTodayTask(page: Page, title: string, extra: { time?: string; priority?: 'High' | 'Medium' | 'Low' } = {}): Promise<void> {
  await viewButton(page, 'Day').click();
  await page.getByRole('button', { name: 'Add task' }).click();
  const dialog = page.getByRole('dialog', { name: 'New task' });
  await dialog.getByLabel('Title').fill(title);
  if (extra.priority) await dialog.getByLabel('Priority').selectOption({ label: extra.priority });
  if (extra.time) await dialog.getByLabel('Due time').fill(extra.time);
  await dialog.getByRole('button', { name: 'Create task' }).click();
  await dialog.waitFor({ state: 'hidden' });
}
