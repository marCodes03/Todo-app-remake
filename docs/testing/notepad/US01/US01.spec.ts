import { test, expect, goTo } from '../../fixtures';
import { bodyBox, noteList, noteRow, titleBox, writeNote } from '../../fixtures/notes';

test.describe('NOTE-US01 Write notes that save themselves', () => {
  test.beforeEach(async ({ app }) => {
    await goTo(app, 'Notepad');
  });

  test('NOTE-US01-TC01 a new account sees the empty state', async ({ app }) => {
    await expect(app.getByRole('heading', { name: 'No notes yet' })).toBeVisible();
    await expect(app.getByRole('button', { name: 'Create your first note' })).toBeVisible();
    await expect(app.getByRole('button', { name: 'Add a welcome note' })).toBeVisible();
  });

  test('NOTE-US01-TC02 a note autosaves and appears in the list', async ({ app }) => {
    await app.getByRole('button', { name: 'Create your first note' }).click();
    await expect(titleBox(app)).toBeFocused();
    await expect(noteList(app)).toContainText('Untitled');
    await titleBox(app).fill('Meeting notes');
    await bodyBox(app).fill('Agenda goes here');
    await expect(app.getByText('Saved', { exact: true })).toBeVisible();
    await expect(noteRow(app, 'Meeting notes')).toBeVisible();
  });

  test('NOTE-US01-TC03 the word counter follows the body', async ({ app }) => {
    await app.getByRole('button', { name: 'Create your first note' }).click();
    await bodyBox(app).fill('one');
    await expect(app.getByText('1 word', { exact: true })).toBeVisible();
    await bodyBox(app).fill('one two three');
    await expect(app.getByText('3 words', { exact: true })).toBeVisible();
  });

  test('NOTE-US01-TC04 a saved note survives a reload', async ({ app }) => {
    await writeNote(app, 'Persistent', 'Still here');
    await app.reload();
    await noteRow(app, 'Persistent').click();
    await expect(titleBox(app)).toHaveValue('Persistent');
    await expect(bodyBox(app)).toHaveValue('Still here');
  });

  test('NOTE-US01-TC05 leaving the page right after typing does not lose text', async ({ app }) => {
    await app.getByRole('button', { name: 'Create your first note' }).click();
    await titleBox(app).fill('Quick exit');
    await bodyBox(app).fill('typed then left immediately');
    await goTo(app, 'Kanban Tasks');
    await goTo(app, 'Notepad');
    await noteRow(app, 'Quick exit').click();
    await expect(bodyBox(app)).toHaveValue('typed then left immediately');
  });

  test('NOTE-US01-TC06 selecting another note loads its content', async ({ app }) => {
    await writeNote(app, 'First note', 'alpha body');
    await writeNote(app, 'Second note', 'beta body');
    await noteRow(app, 'First note').click();
    await expect(bodyBox(app)).toHaveValue('alpha body');
    await expect(noteRow(app, 'First note')).toHaveAttribute('aria-current', 'true');
  });

  test('NOTE-US01-TC07 the title is capped at 255 characters', async ({ app }) => {
    await app.getByRole('button', { name: 'Create your first note' }).click();
    await titleBox(app).fill('t'.repeat(300));
    expect((await titleBox(app).inputValue()).length).toBe(255);
  });

  test('NOTE-US01-TC08 the welcome note is created and selected', async ({ app }) => {
    await app.getByRole('button', { name: 'Add a welcome note' }).click();
    await expect(titleBox(app)).toHaveValue('Welcome to your notes');
  });

  test('NOTE-US01-TC09 the body is capped at 200,000 characters', async ({ app }) => {
    await app.getByRole('button', { name: 'Create your first note' }).click();
    await bodyBox(app).evaluate((el: HTMLTextAreaElement) => {
      el.value = 'a'.repeat(200_001);
      el.dispatchEvent(new Event('input', { bubbles: true }));
    });
    const len = (await bodyBox(app).inputValue()).length;
    expect(len).toBeLessThanOrEqual(200_000);
    await expect(app.getByText(/\/ 200,000 characters/)).toBeVisible();
  });
});
