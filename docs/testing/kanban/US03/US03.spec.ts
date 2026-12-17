import { test, expect, goTo } from '../../fixtures';
import { addTask, card, openTask } from '../../fixtures/board';

test.describe('KAN-US03 View and edit a task', () => {
  test.beforeEach(async ({ app }) => {
    await goTo(app, 'Kanban Tasks');
    await addTask(app, {
      title: 'Plan launch',
      description: 'Pick a date',
      priority: 'Medium',
      estimate: 4,
      subtasks: ['Book venue', 'Send invites'],
    });
  });

  test('KAN-US03-TC01 the drawer shows the saved details', async ({ app }) => {
    const dialog = await openTask(app, 'Plan launch');
    await expect(dialog).toHaveAttribute('aria-modal', 'true');
    await expect(dialog).toContainText('Medium priority');
    await expect(dialog).toContainText('Pick a date');
    await expect(dialog).toContainText('0/4');
    await expect(dialog).toContainText('No due date');
    await expect(dialog.getByLabel('Status')).toHaveValue('TODO');
  });

  test('KAN-US03-TC02 edits are saved and persist', async ({ app }) => {
    const dialog = await openTask(app, 'Plan launch');
    await dialog.getByRole('button', { name: 'Edit details' }).click();
    await dialog.getByLabel('Title').fill('Plan the launch party');
    await dialog.getByLabel('Priority').selectOption({ label: 'High' });
    await dialog.getByRole('button', { name: 'Save changes' }).click();
    await expect(dialog.getByRole('heading', { name: 'Plan the launch party' })).toBeVisible();
    await expect(dialog).toContainText('High priority');
    await dialog.getByRole('button', { name: 'Close' }).click();

    await app.reload();
    await expect(card(app, 'Plan the launch party')).toBeVisible();
  });

  test('KAN-US03-TC03 Cancel keeps the original values', async ({ app }) => {
    const dialog = await openTask(app, 'Plan launch');
    await dialog.getByRole('button', { name: 'Edit details' }).click();
    await dialog.getByLabel('Title').fill('Changed my mind');
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(dialog.getByRole('heading', { name: 'Plan launch' })).toBeVisible();
  });

  test('KAN-US03-TC04 ticking subtasks updates the counter, bar and card', async ({ app }) => {
    const dialog = await openTask(app, 'Plan launch');
    await dialog.getByRole('checkbox', { name: 'Book venue' }).click();
    await expect(dialog.getByRole('checkbox', { name: 'Book venue' })).toHaveAttribute('aria-checked', 'true');
    await expect(dialog).toContainText('1/2');
    await expect(dialog.getByRole('progressbar', { name: 'Subtask progress' })).toHaveAttribute('aria-valuenow', '50');
    await dialog.getByRole('button', { name: 'Close' }).click();
    await expect(app.getByLabel('1 of 2 subtasks done')).toBeVisible();

    const again = await openTask(app, 'Plan launch');
    await again.getByRole('checkbox', { name: 'Book venue' }).click();
    await expect(again.getByRole('progressbar', { name: 'Subtask progress' })).toHaveAttribute('aria-valuenow', '0');
  });

  test('KAN-US03-TC05 subtasks can be added and removed in view mode', async ({ app }) => {
    const dialog = await openTask(app, 'Plan launch');
    await dialog.getByLabel('New subtask').fill('New step');
    await dialog.getByLabel('New subtask').press('Enter');
    await expect(dialog.getByRole('checkbox', { name: 'New step' })).toBeVisible();
    await dialog.getByRole('button', { name: 'Remove subtask New step' }).click();
    await expect(dialog.getByRole('checkbox', { name: 'New step' })).toHaveCount(0);
  });

  test('KAN-US03-TC06 +1 increments completed Pomodoros', async ({ app }) => {
    const dialog = await openTask(app, 'Plan launch');
    await dialog.getByRole('button', { name: 'Add one completed Pomodoro' }).click();
    await dialog.getByRole('button', { name: 'Add one completed Pomodoro' }).click();
    await expect(dialog).toContainText('2/4');
  });

  test('KAN-US03-TC07 Escape closes the drawer and restores focus to the card', async ({ app }) => {
    const dialog = await openTask(app, 'Plan launch');
    await app.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(card(app, 'Plan launch')).toBeFocused();
  });

  test('KAN-US03-TC08 an emptied title cannot be saved', async ({ app }) => {
    const dialog = await openTask(app, 'Plan launch');
    await dialog.getByRole('button', { name: 'Edit details' }).click();
    await dialog.getByLabel('Title').fill('');
    await dialog.getByRole('button', { name: 'Save changes' }).click();
    await expect(dialog.getByText('A title is required.')).toBeVisible();
    await expect(dialog.getByRole('button', { name: 'Save changes' })).toBeVisible();
  });

  test('KAN-US03-TC09 Cancel (not Escape) is the supported way to drop edits', async ({ app }) => {
    const dialog = await openTask(app, 'Plan launch');
    await dialog.getByRole('button', { name: 'Edit details' }).click();
    await dialog.getByLabel('Description').fill('half-typed');
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(dialog).toContainText('Pick a date');
    // Escape-with-unsaved-edits behaviour is exploratory: see defects.md before asserting it.
  });
});
