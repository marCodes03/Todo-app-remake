import { expect, type Locator, type Page } from '@playwright/test';

export type Status = 'To Do' | 'In Progress' | 'Done';
export type Priority = 'High' | 'Medium' | 'Low';

export interface NewTask {
  title: string;
  description?: string;
  priority?: Priority;
  status?: Status;
  estimate?: number;
  subtasks?: string[];
}

/** The card for a task, on the Kanban board or anywhere it is rendered as a card. */
export const card = (page: Page, title: string): Locator => page.getByRole('button', { name: `Open task: ${title}` });

/** A board column's list of cards. */
export const column = (page: Page, status: Status): Locator => page.getByRole('list', { name: `${status} tasks` });

/** Fills the create form in an already-open "New task" drawer and saves it. */
export async function fillAndCreate(page: Page, t: NewTask): Promise<void> {
  const dialog = page.getByRole('dialog', { name: 'New task' });
  await expect(dialog).toBeVisible();
  await dialog.getByLabel('Title').fill(t.title);
  if (t.description) await dialog.getByLabel('Description').fill(t.description);
  if (t.priority) await dialog.getByLabel('Priority').selectOption({ label: t.priority });
  if (t.status) await dialog.getByLabel('Status').selectOption({ label: t.status });
  if (t.estimate !== undefined) await dialog.getByLabel('Est. Pomodoros').fill(String(t.estimate));
  for (const [i, sub] of (t.subtasks ?? []).entries()) {
    await dialog.getByRole('button', { name: 'Add subtask' }).click();
    await dialog.getByLabel(`Subtask ${i + 1}`).fill(sub);
  }
  await dialog.getByRole('button', { name: 'Create task' }).click();
  await expect(dialog).toBeHidden();
}

/** Creates a task from the Kanban page (works on both the empty and the populated board). */
export async function addTask(page: Page, t: NewTask): Promise<void> {
  await page.getByRole('button', { name: /^(Create your first task|New task)$/ }).click();
  await fillAndCreate(page, t);
  await expect(card(page, t.title)).toBeVisible();
}

/** Opens the task drawer (view mode) for a card. */
export async function openTask(page: Page, title: string): Promise<Locator> {
  await card(page, title).click();
  const dialog = page.locator('aside[role="dialog"]');
  await expect(dialog.getByRole('heading', { name: title })).toBeVisible();
  return dialog;
}

/** Moves a card with its action menu (the non-drag path). */
export async function moveVia(page: Page, title: string, to: Status): Promise<void> {
  await page.getByRole('button', { name: `Actions for ${title}` }).click();
  await page.getByRole('menuitem', { name: `Move to ${to}` }).click();
}

/** A toast (they render inside a polite live region). */
export const toast = (page: Page, text: string | RegExp): Locator => page.getByRole('status').filter({ hasText: text });
