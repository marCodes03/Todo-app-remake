import { test, expect, goTo, profileButton } from '../../fixtures';
import { addTask, card, column, toast } from '../../fixtures/board';

const archiveButton = (page: import('@playwright/test').Page) => page.getByRole('button', { name: 'Archive completed tasks' });
const modal = (page: import('@playwright/test').Page) => page.getByRole('dialog', { name: 'Archived tasks' });

test.describe('KAN-US05 Archive and restore', () => {
  test.beforeEach(async ({ app }) => {
    await goTo(app, 'Kanban Tasks');
  });

  test('KAN-US05-TC01 the archive button only exists when Done has tasks', async ({ app }) => {
    await addTask(app, { title: 'Open item' });
    await expect(archiveButton(app)).toHaveCount(0);
    await addTask(app, { title: 'Finished item', status: 'Done' });
    await expect(archiveButton(app)).toBeVisible();
  });

  test('KAN-US05-TC02 archiving clears Done and fills the archive', async ({ app }) => {
    await addTask(app, { title: 'Done A', status: 'Done' });
    await addTask(app, { title: 'Done B', status: 'Done' });
    await archiveButton(app).click();
    await expect(toast(app, 'Archived 2 completed tasks')).toBeVisible();
    await expect(card(app, 'Done A')).toHaveCount(0);
    await expect(card(app, 'Done B')).toHaveCount(0);
    await expect(app.getByRole('button', { name: 'Archived (2)' })).toBeVisible();
  });

  test('KAN-US05-TC03 no archive button when nothing is Done', async ({ app }) => {
    await addTask(app, { title: 'Still open' });
    await expect(archiveButton(app)).toHaveCount(0);
  });

  test('KAN-US05-TC04 Restore returns a task to Done', async ({ app }) => {
    await addTask(app, { title: 'Back again', status: 'Done' });
    await archiveButton(app).click();
    await app.getByRole('button', { name: 'Archived (1)' }).click();
    await modal(app).getByRole('button', { name: 'Restore' }).click();
    await expect(toast(app, 'Task restored to Done')).toBeVisible();
    await modal(app).getByRole('button', { name: 'Close' }).click();
    await expect(column(app, 'Done').getByRole('button', { name: 'Open task: Back again' })).toBeVisible();
  });

  test('KAN-US05-TC05 Delete forever needs a second confirmation', async ({ app }) => {
    await addTask(app, { title: 'Gone for good', status: 'Done' });
    await archiveButton(app).click();
    await app.getByRole('button', { name: 'Archived (1)' }).click();

    await modal(app).getByRole('button', { name: 'Delete Gone for good permanently' }).click();
    await modal(app).getByRole('button', { name: 'Keep' }).click();
    await expect(modal(app)).toContainText('Gone for good');

    await modal(app).getByRole('button', { name: 'Delete Gone for good permanently' }).click();
    await modal(app).getByRole('button', { name: 'Delete forever' }).click();
    await expect(toast(app, 'Task deleted permanently')).toBeVisible();
    await expect(modal(app)).not.toContainText('Gone for good');
  });

  test('KAN-US05-TC06 the profile menu opens the archive from any page', async ({ app }) => {
    await addTask(app, { title: 'Filed away', status: 'Done' });
    await archiveButton(app).click();
    await goTo(app, 'Notepad');
    await profileButton(app).click();
    await app.getByRole('menuitem', { name: 'Archived Tasks' }).click();
    await expect(modal(app)).toContainText('Filed away');
  });

  test('KAN-US05-TC07 archived tasks are not offered in the Focus Timer', async ({ app }) => {
    await addTask(app, { title: 'Archived focus', status: 'Done' });
    await archiveButton(app).click();
    await goTo(app, 'Focus Timer');
    await expect(app.getByLabel('Working on').locator('option').filter({ hasText: 'Archived focus' })).toHaveCount(0);
  });
});
