import { test, expect, goTo } from '../../fixtures';
import { addTask, card, toast } from '../../fixtures/board';
import { writeNote } from '../../fixtures/notes';
import { kpi, logFocusSessions } from '../../fixtures/dashboard';
import { finishInterval, modeButton, setSetting, startPause, useFakeClock } from '../../fixtures/timer';

test.describe('DASH-US02 KPIs reflect real data', () => {
  test('DASH-US02-TC01 Focus sessions drive Pomodoros and focus minutes', async ({ app }) => {
    await useFakeClock(app);
    await logFocusSessions(app, 2);
    await expect(kpi(app, 'Completed Pomodoros').locator('p').first()).toHaveText('2');
    await expect(kpi(app, 'Total focus time')).toContainText(/2 minutes? logged/);
  });

  test('DASH-US02-TC02 breaks are not Pomodoros', async ({ app }) => {
    await useFakeClock(app);
    await goTo(app, 'Focus Timer');
    await setSetting(app, 'Short break (min)', 1);
    await modeButton(app, 'Short Break').click();
    await startPause(app).click();
    await finishInterval(app, 61_000);
    await goTo(app, 'Dashboard');
    await expect(kpi(app, 'Completed Pomodoros').locator('p').first()).toHaveText('0');
  });

  test('DASH-US02-TC03 completion rate is Done over total', async ({ app }) => {
    await goTo(app, 'Kanban Tasks');
    await addTask(app, { title: 'Finished', status: 'Done' });
    await addTask(app, { title: 'Pending' });
    await goTo(app, 'Dashboard');
    await expect(kpi(app, 'Completion rate')).toContainText('50%');
    await expect(kpi(app, 'Completion rate')).toContainText('1 of 2 tasks done');
  });

  test('DASH-US02-TC04 archived tasks leave the rate', async ({ app }) => {
    await goTo(app, 'Kanban Tasks');
    await addTask(app, { title: 'Finished', status: 'Done' });
    await addTask(app, { title: 'Pending' });
    await app.getByRole('button', { name: 'Archive completed tasks' }).click();
    await goTo(app, 'Dashboard');
    await expect(kpi(app, 'Completion rate')).toContainText('0 of 1 tasks done');
    await expect(kpi(app, 'Completion rate')).toContainText('0%');
  });

  test('DASH-US02-TC05 deleted tasks never count', async ({ app }) => {
    await goTo(app, 'Kanban Tasks');
    await addTask(app, { title: 'Keep', status: 'Done' });
    await addTask(app, { title: 'Remove' });
    await app.getByRole('button', { name: 'Actions for Remove' }).click();
    await app.getByRole('menuitem', { name: 'Delete' }).click();
    await app.getByRole('dialog', { name: 'Delete this task?' }).getByRole('button', { name: 'Delete' }).click();
    await expect(card(app, 'Remove')).toHaveCount(0);
    await expect(toast(app, 'Task deleted')).toBeVisible();
    await goTo(app, 'Dashboard');
    await expect(kpi(app, 'Completion rate')).toContainText('100%');
    await expect(kpi(app, 'Completion rate')).toContainText('1 of 1 tasks done');
  });

  test('DASH-US02-TC06 the notes count follows the notes', async ({ app }) => {
    await goTo(app, 'Notepad');
    await writeNote(app, 'One', 'a');
    await goTo(app, 'Dashboard');
    await expect(kpi(app, 'Notes')).toContainText('Note written');
    await goTo(app, 'Notepad');
    await writeNote(app, 'Two', 'b');
    await goTo(app, 'Dashboard');
    await expect(kpi(app, 'Notes').locator('p').first()).toHaveText('2');
    await expect(kpi(app, 'Notes')).toContainText('Notes written');
  });

  test('DASH-US02-TC07 returning to the dashboard shows fresh numbers without a reload', async ({ app }) => {
    await expect(kpi(app, 'Completion rate')).toContainText('—');
    await goTo(app, 'Kanban Tasks');
    await addTask(app, { title: 'Quick', status: 'Done' });
    await goTo(app, 'Dashboard');
    await expect(kpi(app, 'Completion rate')).toContainText('100%');
  });
});
