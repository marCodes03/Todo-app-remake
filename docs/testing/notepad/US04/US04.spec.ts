import { test, expect, goTo } from '../../fixtures';
import { toast } from '../../fixtures/board';
import { bodyBox, noteList, noteRow, titleBox, writeNote } from '../../fixtures/notes';

const search = (page: import('@playwright/test').Page) => page.getByRole('searchbox', { name: 'Search tasks and notes' });
const deleteNote = (page: import('@playwright/test').Page) => page.getByRole('button', { name: 'Delete note' }).click();
const confirm = (page: import('@playwright/test').Page) => page.getByRole('dialog', { name: 'Delete this note?' });

test.describe('NOTE-US04 Find and delete notes', () => {
  test.beforeEach(async ({ app }) => {
    await goTo(app, 'Notepad');
  });

  test('NOTE-US04-TC01 search finds notes by body text', async ({ app }) => {
    await writeNote(app, 'Groceries', 'milk and eggs');
    await writeNote(app, 'Work', 'quarterly review');
    await search(app).fill('eggs');
    await expect(noteRow(app, 'Groceries')).toBeVisible();
    await expect(noteRow(app, 'Work')).toHaveCount(0);
  });

  test('NOTE-US04-TC02 search ignores case', async ({ app }) => {
    await writeNote(app, 'Groceries', 'milk and eggs');
    await search(app).fill('EGGS');
    await expect(noteRow(app, 'Groceries')).toBeVisible();
  });

  test('NOTE-US04-TC03 no match shows a message; clearing restores the list', async ({ app }) => {
    await writeNote(app, 'Groceries', 'milk and eggs');
    await search(app).fill('zzzzqqqq');
    await expect(noteList(app).getByText('No notes match your search.')).toBeVisible();
    await search(app).fill('');
    await expect(noteRow(app, 'Groceries')).toBeVisible();
  });

  test('NOTE-US04-TC04 Cancel keeps the note', async ({ app }) => {
    await writeNote(app, 'Keep me', 'body');
    await deleteNote(app);
    await expect(confirm(app)).toContainText('Keep me');
    await confirm(app).getByRole('button', { name: 'Cancel' }).click();
    await expect(noteRow(app, 'Keep me')).toBeVisible();
  });

  test('NOTE-US04-TC05 Undo brings a deleted note back with its content', async ({ app }) => {
    await writeNote(app, 'Oops', 'important body');
    await writeNote(app, 'Other', 'second');
    await noteRow(app, 'Oops').click();
    await deleteNote(app);
    await confirm(app).getByRole('button', { name: 'Delete' }).click();
    await expect(noteRow(app, 'Oops')).toHaveCount(0);
    await toast(app, 'Note deleted').getByRole('button', { name: 'Undo' }).click();
    await noteRow(app, 'Oops').click();
    await expect(titleBox(app)).toHaveValue('Oops');
    await expect(bodyBox(app)).toHaveValue('important body');
  });

  test('NOTE-US04-TC06 a deleted note stays deleted after reload', async ({ app }) => {
    await writeNote(app, 'Temporary', 'x');
    await writeNote(app, 'Permanent', 'y');
    await noteRow(app, 'Temporary').click();
    await deleteNote(app);
    await confirm(app).getByRole('button', { name: 'Delete' }).click();
    await app.reload();
    await expect(noteRow(app, 'Permanent')).toBeVisible();
    await expect(noteRow(app, 'Temporary')).toHaveCount(0);
  });

  test('NOTE-US04-TC07 deleting the last note returns to the empty state', async ({ app }) => {
    await writeNote(app, 'Solo', 'only one');
    await deleteNote(app);
    await confirm(app).getByRole('button', { name: 'Delete' }).click();
    await expect(app.getByRole('heading', { name: 'No notes yet' })).toBeVisible();
  });
});
