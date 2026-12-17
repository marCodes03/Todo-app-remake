import { test, expect, goTo } from '../../fixtures';
import { addTask, openTask } from '../../fixtures/board';
import { display, finishInterval, modeButton, setSetting, startPause, useFakeClock } from '../../fixtures/timer';

const workingOn = (page: import('@playwright/test').Page) => page.getByLabel('Working on');
const miniTimer = (page: import('@playwright/test').Page) => page.getByRole('link', { name: /^Focus timer: / });

test.describe('POM-US04 Link a task, mini-timer', () => {
  test.beforeEach(async ({ app }) => {
    await useFakeClock(app);
    await goTo(app, 'Kanban Tasks');
  });

  test('POM-US04-TC01 only open tasks are offered', async ({ app }) => {
    await addTask(app, { title: 'Open one' });
    await addTask(app, { title: 'Open two' });
    await addTask(app, { title: 'Finished', status: 'Done' });
    await goTo(app, 'Focus Timer');
    const options = workingOn(app).locator('option');
    await expect(options).toHaveCount(3); // None + 2 open
    await expect(options.filter({ hasText: 'Finished' })).toHaveCount(0);
    await expect(options.filter({ hasText: 'None (standalone focus)' })).toHaveCount(1);
  });

  test('POM-US04-TC02 a finished Focus adds a Pomodoro to the bound task', async ({ app }) => {
    await addTask(app, { title: 'Deep work', estimate: 3 });
    await goTo(app, 'Focus Timer');
    await setSetting(app, 'Focus (min)', 1);
    const label = (await workingOn(app).locator('option').filter({ hasText: 'Deep work' }).textContent())!.trim();
    await workingOn(app).selectOption({ label });
    await startPause(app).click();
    await finishInterval(app, 61_000);
    await expect(app.getByText('1 of 8 Focus sessions today')).toBeVisible();

    await goTo(app, 'Kanban Tasks');
    const dialog = await openTask(app, 'Deep work');
    await expect(dialog).toContainText('1/3');
  });

  test('POM-US04-TC03 a standalone Focus only counts toward the goal', async ({ app }) => {
    await addTask(app, { title: 'Untouched', estimate: 2 });
    await goTo(app, 'Focus Timer');
    await setSetting(app, 'Focus (min)', 1);
    await startPause(app).click();
    await finishInterval(app, 61_000);
    await expect(app.getByText('1 of 8 Focus sessions today')).toBeVisible();
    await goTo(app, 'Kanban Tasks');
    await expect((await openTask(app, 'Untouched'))).toContainText('0/2');
  });

  test('POM-US04-TC04 breaks never add a Pomodoro', async ({ app }) => {
    await addTask(app, { title: 'Rest test', estimate: 2 });
    await goTo(app, 'Focus Timer');
    await setSetting(app, 'Short break (min)', 1);
    const label = (await workingOn(app).locator('option').filter({ hasText: 'Rest test' }).textContent())!.trim();
    await workingOn(app).selectOption({ label });
    await modeButton(app, 'Short Break').click();
    await startPause(app).click();
    await finishInterval(app, 61_000);
    await goTo(app, 'Kanban Tasks');
    await expect((await openTask(app, 'Rest test'))).toContainText('0/2');
  });

  test('POM-US04-TC05 "Focus on this task" binds it and opens the timer', async ({ app }) => {
    await addTask(app, { title: 'Bound from drawer' });
    const dialog = await openTask(app, 'Bound from drawer');
    await dialog.getByRole('button', { name: 'Focus on this task' }).click();
    await expect(app).toHaveURL(/\/pomodoro$/);
    await expect(workingOn(app).locator('option:checked')).toContainText('Bound from drawer');
    await expect(app.getByText('Bound from drawer').first()).toBeVisible();
  });

  test('POM-US04-TC06 Done tasks cannot be focused on', async ({ app }) => {
    await addTask(app, { title: 'Already done', status: 'Done' });
    const dialog = await openTask(app, 'Already done');
    await expect(dialog.getByRole('button', { name: 'Focus on this task' })).toHaveCount(0);
  });

  test('POM-US04-TC07 the mini-timer controls the same timer from any page', async ({ app }) => {
    await goTo(app, 'Notepad');
    await app.getByRole('button', { name: 'Start timer' }).click();
    await expect(app.getByRole('button', { name: 'Pause timer' })).toBeVisible();
    await goTo(app, 'Focus Timer');
    await expect(startPause(app)).toHaveText(/Pause/);
  });

  test('POM-US04-TC08 the mini-timer link announces time and mode', async ({ app }) => {
    await expect(miniTimer(app)).toHaveAttribute('aria-label', /^Focus timer: 25:00, Focus\. Open timer page$/);
    await goTo(app, 'Focus Timer');
    await expect(display(app)).toHaveText('25:00');
  });
});
