import { expect, type Locator, type Page } from '@playwright/test';

export const titleBox = (page: Page): Locator => page.getByLabel('Note title');
export const bodyBox = (page: Page): Locator => page.getByLabel('Note body');
export const noteList = (page: Page): Locator => page.getByRole('complementary', { name: 'Notes' });
export const noteRow = (page: Page, title: string): Locator => noteList(page).getByRole('button', { name: new RegExp(title) });

/** Creates a note from the empty state or the list and types into it. Waits for autosave to settle. */
export async function writeNote(page: Page, title: string, body: string): Promise<void> {
  await page.getByRole('button', { name: /^(Create your first note|New note)$/ }).click();
  await titleBox(page).fill(title);
  await bodyBox(page).fill(body);
  // The editor may already read "Saved" before the 300 ms debounce fires; let it pass, then wait for the real save.
  await page.waitForTimeout(450);
  await expect(page.getByText('Saved', { exact: true })).toBeVisible();
}

export async function preview(page: Page): Promise<Locator> {
  await page.getByRole('group', { name: 'Editor mode' }).getByRole('button', { name: 'Preview' }).click();
  return page.getByLabel('Rendered note');
}
