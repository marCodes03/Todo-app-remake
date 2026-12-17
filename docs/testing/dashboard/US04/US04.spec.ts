import { test, expect, goTo } from '../../fixtures';
import { addTask, openTask } from '../../fixtures/board';
import { priorityCard } from '../../fixtures/dashboard';

const bar = (page: import('@playwright/test').Page, p: 'High' | 'Medium' | 'Low') => priorityCard(page).getByRole('progressbar', { name: new RegExp(`^${p} priority: `) });

test.describe('DASH-US04 Tasks by priority', () => {
  test('DASH-US04-TC01 empty state links to the board', async ({ app }) => {
    await expect(priorityCard(app)).toContainText('No tasks yet.');
    await priorityCard(app).getByRole('link', { name: 'Add a task on the board' }).click();
    await expect(app).toHaveURL(/\/kanban$/);
  });

  test('DASH-US04-TC02 sample data produces a 40/40/20 split', async ({ app }) => {
    await goTo(app, 'Kanban Tasks');
    await app.getByRole('button', { name: 'Load sample data' }).click();
    await goTo(app, 'Dashboard');
    await expect(bar(app, 'High')).toHaveAttribute('aria-label', 'High priority: 2 tasks, 40 percent');
    await expect(bar(app, 'Medium')).toHaveAttribute('aria-label', 'Medium priority: 2 tasks, 40 percent');
    await expect(bar(app, 'Low')).toHaveAttribute('aria-label', 'Low priority: 1 task, 20 percent');
    await expect(priorityCard(app)).toContainText('2 tasks · 40%');
  });

  test('DASH-US04-TC03 a single task fills its bar', async ({ app }) => {
    await goTo(app, 'Kanban Tasks');
    await addTask(app, { title: 'Only one', priority: 'High' });
    await goTo(app, 'Dashboard');
    await expect(bar(app, 'High')).toHaveAttribute('aria-label', 'High priority: 1 task, 100 percent');
    await expect(bar(app, 'Low')).toHaveAttribute('aria-label', 'Low priority: 0 tasks, 0 percent');
  });

  test('DASH-US04-TC04 re-prioritising changes the split', async ({ app }) => {
    await goTo(app, 'Kanban Tasks');
    await addTask(app, { title: 'Shifter', priority: 'High' });
    const dialog = await openTask(app, 'Shifter');
    await dialog.getByRole('button', { name: 'Edit details' }).click();
    await dialog.getByLabel('Priority').selectOption({ label: 'Low' });
    await dialog.getByRole('button', { name: 'Save changes' }).click();
    await dialog.getByRole('button', { name: 'Close' }).click();
    await goTo(app, 'Dashboard');
    await expect(bar(app, 'Low')).toHaveAttribute('aria-label', 'Low priority: 1 task, 100 percent');
    await expect(bar(app, 'High')).toHaveAttribute('aria-label', 'High priority: 0 tasks, 0 percent');
  });

  test('DASH-US04-TC05 archived tasks are not counted', async ({ app }) => {
    await goTo(app, 'Kanban Tasks');
    await app.getByRole('button', { name: 'Load sample data' }).click();
    await app.getByRole('button', { name: 'Archive completed tasks' }).click();
    await goTo(app, 'Dashboard');
    await expect(bar(app, 'Medium')).toHaveAttribute('aria-label', /^Medium priority: 1 task, /);
  });

  test('DASH-US04-TC06 percentages sum to about 100', async ({ app }) => {
    await goTo(app, 'Kanban Tasks');
    await addTask(app, { title: 'H', priority: 'High' });
    await addTask(app, { title: 'M', priority: 'Medium' });
    await addTask(app, { title: 'L', priority: 'Low' });
    await goTo(app, 'Dashboard');
    const labels = await priorityCard(app).getByRole('progressbar').evaluateAll((els) => els.map((e) => e.getAttribute('aria-label')!));
    const sum = labels.map((l) => Number(/(\d+) percent/.exec(l)![1])).reduce((a, b) => a + b, 0);
    expect(sum).toBeGreaterThanOrEqual(99);
    expect(sum).toBeLessThanOrEqual(101);
  });
});
