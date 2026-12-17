import { test, expect, goTo } from '../../fixtures';
import { addTask, card, column, fillAndCreate, openTask, toast } from '../../fixtures/board';

test.describe('KAN-US01 Create a task', () => {
  test.beforeEach(async ({ app }) => {
    await goTo(app, 'Kanban Tasks');
  });

  test('KAN-US01-TC01 a new account sees the empty state', async ({ app }) => {
    await expect(app.getByRole('heading', { name: 'Your board is empty' })).toBeVisible();
    await expect(app.getByRole('button', { name: 'Create your first task' })).toBeVisible();
    await expect(app.getByRole('button', { name: 'Load sample data' })).toBeVisible();
  });

  test('KAN-US01-TC02 a full task is created with its details', async ({ app }) => {
    await app.getByRole('button', { name: 'Create your first task' }).click();
    await fillAndCreate(app, {
      title: 'Write report',
      description: 'Quarterly numbers',
      priority: 'High',
      estimate: 3,
      subtasks: ['Gather data', 'Draft'],
    });
    await expect(toast(app, 'Task created')).toBeVisible();
    await expect(column(app, 'To Do').getByRole('button', { name: 'Open task: Write report' })).toBeVisible();

    const dialog = await openTask(app, 'Write report');
    await expect(dialog).toContainText('High priority');
    await expect(dialog).toContainText('Quarterly numbers');
    await expect(dialog).toContainText('0/3');
    await expect(dialog.getByRole('checkbox', { name: 'Gather data' })).toBeVisible();
    await expect(dialog.getByRole('checkbox', { name: 'Draft' })).toBeVisible();
  });

  test('KAN-US01-TC03 a column "+" presets that column', async ({ app }) => {
    await addTask(app, { title: 'Seed' });
    await app.getByRole('button', { name: 'Add task to In Progress' }).click();
    await expect(app.getByRole('dialog', { name: 'New task' }).getByLabel('Status')).toHaveValue('IN_PROGRESS');
    await fillAndCreate(app, { title: 'Already started' });
    await expect(column(app, 'In Progress').getByRole('button', { name: 'Open task: Already started' })).toBeVisible();
  });

  test('KAN-US01-TC04 a missing or blank title is rejected', async ({ app }) => {
    await app.getByRole('button', { name: 'Create your first task' }).click();
    const dialog = app.getByRole('dialog', { name: 'New task' });
    await dialog.getByRole('button', { name: 'Create task' }).click();
    await expect(dialog.getByText('A title is required.')).toBeVisible();

    await dialog.getByLabel('Title').fill('    ');
    await dialog.getByRole('button', { name: 'Create task' }).click();
    await expect(dialog.getByText('A title is required.')).toBeVisible();
    await expect(dialog).toBeVisible();
  });

  test('KAN-US01-TC05 the title is capped at 255 characters', async ({ app }) => {
    await app.getByRole('button', { name: 'Create your first task' }).click();
    const title = app.getByRole('dialog', { name: 'New task' }).getByLabel('Title');
    await title.fill('x'.repeat(300));
    expect((await title.inputValue()).length).toBe(255);
  });

  test('KAN-US01-TC06 a created task survives a reload', async ({ app }) => {
    await app.getByRole('button', { name: 'Create your first task' }).click();
    await fillAndCreate(app, { title: 'Still here after reload' });
    await app.reload();
    await expect(card(app, 'Still here after reload')).toBeVisible();
  });

  test('KAN-US01-TC07 Cancel discards the draft', async ({ app }) => {
    await app.getByRole('button', { name: 'Create your first task' }).click();
    const dialog = app.getByRole('dialog', { name: 'New task' });
    await dialog.getByLabel('Title').fill('Never saved');
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(dialog).toBeHidden();
    await expect(app.getByRole('heading', { name: 'Your board is empty' })).toBeVisible();
  });

  test('KAN-US01-TC08 out-of-range estimates do not produce a corrupt task', async ({ app }) => {
    await app.getByRole('button', { name: 'Create your first task' }).click();
    const dialog = app.getByRole('dialog', { name: 'New task' });
    await dialog.getByLabel('Title').fill('Estimate edge');
    await dialog.getByLabel('Est. Pomodoros').fill('-1');
    await dialog.getByRole('button', { name: 'Create task' }).click();
    // Either the form refuses (dialog stays) or the value is clamped. Both are acceptable; a negative total is not.
    if (await dialog.isVisible()) return;
    const opened = await openTask(app, 'Estimate edge');
    await expect(opened).not.toContainText('/-');
  });

  test('KAN-US01-TC09 HTML in a title is shown as text, not executed', async ({ app }) => {
    let dialogFired = false;
    app.on('dialog', (d) => {
      dialogFired = true;
      void d.dismiss();
    });
    const evil = '<img src=x onerror="alert(1)">';
    await app.getByRole('button', { name: 'Create your first task' }).click();
    await fillAndCreate(app, { title: evil });
    await expect(card(app, evil)).toBeVisible();
    await app.waitForTimeout(300);
    expect(dialogFired).toBe(false);
    await expect(app.locator('img[src="x"]')).toHaveCount(0);
  });
});
