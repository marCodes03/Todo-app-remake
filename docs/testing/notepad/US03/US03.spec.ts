import { test, expect, goTo } from '../../fixtures';
import { card, column, toast } from '../../fixtures/board';
import { bodyBox, titleBox, writeNote } from '../../fixtures/notes';

const extract = (page: import('@playwright/test').Page) => page.getByRole('button', { name: 'Extract tasks' }).click();

test.describe('NOTE-US03 Extract tasks from a note', () => {
  test.beforeEach(async ({ app }) => {
    await goTo(app, 'Notepad');
  });

  test('NOTE-US03-TC01 unchecked items become To Do tasks', async ({ app }) => {
    await writeNote(app, 'Plan', '- [ ] Call Sam\n- [ ] Book flights');
    await extract(app);
    await expect(toast(app, 'Created 2 tasks from this note')).toBeVisible();
    await goTo(app, 'Kanban Tasks');
    await expect(column(app, 'To Do').getByRole('button', { name: 'Open task: Call Sam' })).toBeVisible();
    await expect(column(app, 'To Do').getByRole('button', { name: 'Open task: Book flights' })).toBeVisible();
  });

  test('NOTE-US03-TC02 checked items and plain text are ignored', async ({ app }) => {
    await writeNote(app, 'Mixed', 'Some intro\n- [x] Already done\n- [ ] Still to do\n- bullet only');
    await extract(app);
    await expect(toast(app, 'Created 1 task from this note')).toBeVisible();
    await goTo(app, 'Kanban Tasks');
    await expect(card(app, 'Still to do')).toBeVisible();
    await expect(card(app, 'Already done')).toHaveCount(0);
    await expect(card(app, 'bullet only')).toHaveCount(0);
  });

  test('NOTE-US03-TC03 extracting twice never duplicates', async ({ app }) => {
    await writeNote(app, 'Twice', '- [ ] Only once');
    await extract(app);
    await expect(toast(app, 'Created 1 task')).toBeVisible();
    await extract(app);
    await expect(toast(app, 'All 1 unchecked item was already turned into tasks')).toBeVisible();
    await goTo(app, 'Kanban Tasks');
    await expect(card(app, 'Only once')).toHaveCount(1);
  });

  test('NOTE-US03-TC04 only new items are created on a later run', async ({ app }) => {
    await writeNote(app, 'Grows', '- [ ] First item');
    await extract(app);
    await bodyBox(app).fill('- [ ] First item\n- [ ] Second item');
    await app.waitForTimeout(450);
    await extract(app);
    await expect(toast(app, 'Created 1 task from this note (1 already extracted)')).toBeVisible();
  });

  test('NOTE-US03-TC05 a note with no checklist says so', async ({ app }) => {
    await writeNote(app, 'Plain', 'Nothing to do here');
    await extract(app);
    await expect(toast(app, 'No unchecked items found')).toBeVisible();
  });

  test('NOTE-US03-TC06 text typed just before Extract is included', async ({ app }) => {
    await app.getByRole('button', { name: 'Create your first note' }).click();
    await titleBox(app).fill('Fast');
    await bodyBox(app).fill('- [ ] Typed a moment ago');
    await extract(app);
    await expect(toast(app, 'Created 1 task from this note')).toBeVisible();
  });
});
