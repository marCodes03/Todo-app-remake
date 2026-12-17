import { test, expect, goTo } from '../../fixtures';
import { addTask, card, column, moveVia, openTask, type Status } from '../../fixtures/board';
import type { Page } from '@playwright/test';

/** CDK drag needs real pointer movement in several steps, not a single jump. */
async function drag(page: Page, from: ReturnType<typeof card>, to: ReturnType<typeof column>) {
  const a = (await from.boundingBox())!;
  const b = (await to.boundingBox())!;
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
  await page.mouse.down();
  await page.mouse.move(a.x + a.width / 2 + 10, a.y + a.height / 2 + 10, { steps: 4 });
  await page.mouse.move(b.x + b.width / 2, b.y + 40, { steps: 15 });
  await page.mouse.up();
}

const count = async (page: Page, status: Status) => column(page, status).getByRole('button', { name: /^Open task:/ }).count();

test.describe('KAN-US02 Move tasks', () => {
  test.beforeEach(async ({ app }) => {
    await goTo(app, 'Kanban Tasks');
  });

  test('KAN-US02-TC01 the action menu moves a card to another column', async ({ app }) => {
    await addTask(app, { title: 'Alpha' });
    await moveVia(app, 'Alpha', 'In Progress');
    await expect(column(app, 'In Progress').getByRole('button', { name: 'Open task: Alpha' })).toBeVisible();
    expect(await count(app, 'To Do')).toBe(0);
    await expect(app.getByRole('status').filter({ hasText: 'Moved Alpha to In Progress' })).toHaveCount(1);
  });

  test('KAN-US02-TC02 Move up/down are disabled at the ends of a column', async ({ app }) => {
    await addTask(app, { title: 'First' });
    await addTask(app, { title: 'Second' });
    const cards = column(app, 'To Do').getByRole('button', { name: /^Open task:/ });
    const top = (await cards.first().getAttribute('aria-label'))!.replace('Open task: ', '');
    const bottom = (await cards.last().getAttribute('aria-label'))!.replace('Open task: ', '');

    await app.getByRole('button', { name: `Actions for ${top}` }).click();
    await expect(app.getByRole('menuitem', { name: 'Move up' })).toBeDisabled();
    await expect(app.getByRole('menuitem', { name: 'Move down' })).toBeEnabled();
    await app.keyboard.press('Escape');

    await app.getByRole('button', { name: `Actions for ${bottom}` }).click();
    await expect(app.getByRole('menuitem', { name: 'Move down' })).toBeDisabled();
    await expect(app.getByRole('menuitem', { name: 'Move up' })).toBeEnabled();
  });

  test('KAN-US02-TC03 a reorder within a column survives a reload', async ({ app }) => {
    await addTask(app, { title: 'One' });
    await addTask(app, { title: 'Two' });
    const names = () => column(app, 'To Do').getByRole('button', { name: /^Open task:/ }).evaluateAll((els) => els.map((e) => e.getAttribute('aria-label')));
    const before = await names();
    const first = before[0]!.replace('Open task: ', '');
    await app.getByRole('button', { name: `Actions for ${first}` }).click();
    await app.getByRole('menuitem', { name: 'Move down' }).click();
    const after = await names();
    expect(after).toEqual([...before].reverse());
    await app.reload();
    expect(await names()).toEqual(after);
  });

  test('KAN-US02-TC04 changing Status in the drawer moves the card', async ({ app }) => {
    await addTask(app, { title: 'Ship it' });
    const dialog = await openTask(app, 'Ship it');
    await dialog.getByLabel('Status').selectOption({ label: 'Done' });
    await dialog.getByRole('button', { name: 'Close' }).click();
    await expect(column(app, 'Done').getByRole('button', { name: 'Open task: Ship it' })).toBeVisible();
  });

  test('KAN-US02-TC05 dragging a card to another column changes its status', async ({ app }) => {
    await addTask(app, { title: 'Draggable' });
    await drag(app, card(app, 'Draggable'), column(app, 'In Progress'));
    await expect(column(app, 'In Progress').getByRole('button', { name: 'Open task: Draggable' })).toBeVisible();
  });

  test('KAN-US02-TC06 the move menu works from the keyboard', async ({ app }) => {
    await addTask(app, { title: 'Keyboard' });
    const actions = app.getByRole('button', { name: 'Actions for Keyboard' });
    await actions.focus();
    await app.keyboard.press('Enter');
    await expect(app.getByRole('menuitem', { name: 'Move to In Progress' })).toBeFocused();
    await app.keyboard.press('Enter');
    await expect(column(app, 'In Progress').getByRole('button', { name: 'Open task: Keyboard' })).toBeVisible();
  });

  test('KAN-US02-TC07 dropping a card on its own column changes nothing', async ({ app }) => {
    await addTask(app, { title: 'Stay put' });
    await drag(app, card(app, 'Stay put'), column(app, 'To Do'));
    await expect(column(app, 'To Do').getByRole('button', { name: 'Open task: Stay put' })).toBeVisible();
    expect(await count(app, 'To Do')).toBe(1);
  });
});
