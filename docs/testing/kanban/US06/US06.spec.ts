import { test, expect, goTo } from '../../fixtures';
import { card, column, toast } from '../../fixtures/board';

const filter = (page: import('@playwright/test').Page, name: 'All' | 'High' | 'Medium' | 'Low') =>
  page.getByRole('group', { name: 'Filter by priority' }).getByRole('button', { name });

test.describe('KAN-US06 Sample data and priority filter', () => {
  test.beforeEach(async ({ app }) => {
    await goTo(app, 'Kanban Tasks');
    await app.getByRole('button', { name: 'Load sample data' }).click();
    await expect(card(app, 'Plan the week')).toBeVisible();
  });

  test('KAN-US06-TC01 sample data fills the board', async ({ app }) => {
    await expect(toast(app, 'Sample tasks added')).toBeVisible();
    await expect(column(app, 'To Do').getByRole('button', { name: /^Open task:/ })).toHaveCount(3);
    await expect(column(app, 'In Progress').getByRole('button', { name: 'Open task: Design review' })).toBeVisible();
    await expect(column(app, 'Done').getByRole('button', { name: 'Open task: Update documentation' })).toBeVisible();
  });

  test('KAN-US06-TC02 filtering by High keeps only High tasks', async ({ app }) => {
    await filter(app, 'High').click();
    await expect(app.getByText('Showing 2 of 5 tasks.')).toBeVisible();
    await expect(card(app, 'Draft project proposal')).toBeVisible();
    await expect(card(app, 'Design review')).toBeVisible();
    await expect(card(app, 'Plan the week')).toHaveCount(0);
    await expect(column(app, 'To Do').getByRole('button', { name: /^Open task:/ })).toHaveCount(1);
  });

  test('KAN-US06-TC03 Clear filters restores everything', async ({ app }) => {
    await filter(app, 'High').click();
    await app.getByRole('button', { name: 'Clear filters' }).click();
    await expect(app.getByText(/Showing \d+ of \d+ tasks/)).toHaveCount(0);
    await expect(app.getByRole('button', { name: /^Open task:/ })).toHaveCount(5);
  });

  test('KAN-US06-TC04 columns with no match say so', async ({ app }) => {
    await filter(app, 'Low').click();
    await expect(card(app, 'Reply to pending emails')).toBeVisible();
    await expect(app.getByText('No matching tasks')).toHaveCount(2);
  });

  test('KAN-US06-TC05 exactly one filter is pressed', async ({ app }) => {
    await filter(app, 'Medium').click();
    await expect(filter(app, 'Medium')).toHaveAttribute('aria-pressed', 'true');
    await expect(filter(app, 'All')).toHaveAttribute('aria-pressed', 'false');
    await expect(filter(app, 'High')).toHaveAttribute('aria-pressed', 'false');
    await expect(filter(app, 'Low')).toHaveAttribute('aria-pressed', 'false');
  });

  test('KAN-US06-TC06 search and priority filter intersect', async ({ app }) => {
    await filter(app, 'High').click();
    await app.getByRole('searchbox', { name: 'Search tasks and notes' }).fill('design');
    await expect(card(app, 'Design review')).toBeVisible();
    await expect(card(app, 'Draft project proposal')).toHaveCount(0);
  });

  test('KAN-US06-TC07 filtering never changes the data', async ({ app }) => {
    await filter(app, 'High').click();
    await app.reload();
    await expect(app.getByRole('button', { name: /^Open task:/ })).toHaveCount(5);
  });
});
