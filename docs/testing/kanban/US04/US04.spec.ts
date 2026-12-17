import { test, expect, goTo } from '../../fixtures';
import { addTask, card, column, moveVia, openTask, toast } from '../../fixtures/board';

async function deleteViaMenu(page: import('@playwright/test').Page, title: string) {
  await page.getByRole('button', { name: `Actions for ${title}` }).click();
  await page.getByRole('menuitem', { name: 'Delete' }).click();
}

test.describe('KAN-US04 Delete and undo', () => {
  test.beforeEach(async ({ app }) => {
    await goTo(app, 'Kanban Tasks');
    await addTask(app, { title: 'Disposable' });
  });

  test('KAN-US04-TC01 confirming deletes the task and offers Undo', async ({ app }) => {
    await deleteViaMenu(app, 'Disposable');
    const confirm = app.getByRole('dialog', { name: 'Delete this task?' });
    await expect(confirm).toContainText('Disposable');
    await confirm.getByRole('button', { name: 'Delete' }).click();
    await expect(card(app, 'Disposable')).toHaveCount(0);
    const t = toast(app, 'Task deleted');
    await expect(t).toBeVisible();
    await expect(t.getByRole('button', { name: 'Undo' })).toBeVisible();
  });

  test('KAN-US04-TC02 Cancel keeps the task', async ({ app }) => {
    await deleteViaMenu(app, 'Disposable');
    await app.getByRole('dialog', { name: 'Delete this task?' }).getByRole('button', { name: 'Cancel' }).click();
    await expect(card(app, 'Disposable')).toBeVisible();
  });

  test('KAN-US04-TC03 Undo restores the task to its column', async ({ app }) => {
    await moveVia(app, 'Disposable', 'In Progress');
    await deleteViaMenu(app, 'Disposable');
    await app.getByRole('dialog', { name: 'Delete this task?' }).getByRole('button', { name: 'Delete' }).click();
    await toast(app, 'Task deleted').getByRole('button', { name: 'Undo' }).click();
    await expect(column(app, 'In Progress').getByRole('button', { name: 'Open task: Disposable' })).toBeVisible();
  });

  test('KAN-US04-TC04 a deleted task stays deleted after reload', async ({ app }) => {
    await deleteViaMenu(app, 'Disposable');
    await app.getByRole('dialog', { name: 'Delete this task?' }).getByRole('button', { name: 'Delete' }).click();
    await app.reload();
    await expect(card(app, 'Disposable')).toHaveCount(0);
  });

  test('KAN-US04-TC05 Delete from the drawer', async ({ app }) => {
    const dialog = await openTask(app, 'Disposable');
    await dialog.getByRole('button', { name: 'Delete' }).click();
    await app.getByRole('dialog', { name: 'Delete this task?' }).getByRole('button', { name: 'Delete' }).click();
    await expect(card(app, 'Disposable')).toHaveCount(0);
  });

  test('KAN-US04-TC06 a deleted task is not offered in the Focus Timer', async ({ app }) => {
    await addTask(app, { title: 'Keeper' });
    await deleteViaMenu(app, 'Disposable');
    await app.getByRole('dialog', { name: 'Delete this task?' }).getByRole('button', { name: 'Delete' }).click();
    await goTo(app, 'Focus Timer');
    const options = app.getByLabel('Working on').locator('option');
    await expect(options.filter({ hasText: 'Keeper' })).toHaveCount(1);
    await expect(options.filter({ hasText: 'Disposable' })).toHaveCount(0);
  });

  test('KAN-US04-TC07 deleting the task bound to the timer leaves the timer usable', async ({ app }) => {
    await goTo(app, 'Focus Timer');
    const label = (await app.getByLabel('Working on').locator('option').filter({ hasText: 'Disposable' }).textContent())!.trim();
    await app.getByLabel('Working on').selectOption({ label });
    await goTo(app, 'Kanban Tasks');
    await deleteViaMenu(app, 'Disposable');
    await app.getByRole('dialog', { name: 'Delete this task?' }).getByRole('button', { name: 'Delete' }).click();
    await goTo(app, 'Focus Timer');
    await expect(app.getByRole('timer', { name: 'Time remaining' })).toBeVisible();
    await expect(app.getByLabel('Working on')).toHaveValue('');
  });

  test('KAN-US04-TC08 the Undo offer expires', async ({ app }) => {
    test.slow();
    await deleteViaMenu(app, 'Disposable');
    await app.getByRole('dialog', { name: 'Delete this task?' }).getByRole('button', { name: 'Delete' }).click();
    await expect(toast(app, 'Task deleted')).toBeVisible();
    await expect(toast(app, 'Task deleted')).toHaveCount(0, { timeout: 12_000 });
  });
});
