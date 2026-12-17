import { test, expect, goTo } from '../../fixtures';
import { monthCell, periodTitle, today, viewButton } from '../../fixtures/calendar';

test.describe('SCH-US01 Browse the schedule', () => {
  test.beforeEach(async ({ app }) => {
    await goTo(app, 'Schedule');
  });

  test('SCH-US01-TC01 opens on a month grid with today marked', async ({ app }) => {
    await expect(viewButton(app, 'Month')).toHaveAttribute('aria-pressed', 'true');
    await expect(app.getByRole('grid', { name: /calendar$/ })).toBeVisible();
    await expect(monthCell(app, await today(app))).toHaveAttribute('aria-current', 'date');
  });

  test('SCH-US01-TC02 switching views changes the content', async ({ app }) => {
    await viewButton(app, 'Week').click();
    await expect(viewButton(app, 'Week')).toHaveAttribute('aria-pressed', 'true');
    await expect(app.getByRole('grid', { name: /calendar$/ })).toHaveCount(0);

    await viewButton(app, 'Day').click();
    await expect(viewButton(app, 'Day')).toHaveAttribute('aria-pressed', 'true');
    await expect(app.getByRole('button', { name: 'Add task' })).toBeVisible();

    await viewButton(app, 'Month').click();
    await expect(app.getByRole('grid', { name: /calendar$/ })).toBeVisible();
  });

  test('SCH-US01-TC03 Previous, Next and Today move the period', async ({ app }) => {
    const start = await periodTitle(app).innerText();
    await app.getByRole('button', { name: 'Next' }).click();
    await expect(periodTitle(app)).not.toHaveText(start);
    await app.getByRole('button', { name: 'Previous' }).click();
    await expect(periodTitle(app)).toHaveText(start);
    await app.getByRole('button', { name: 'Next' }).click();
    await app.getByRole('button', { name: 'Today' }).click();
    await expect(periodTitle(app)).toHaveText(start);
  });

  test('SCH-US01-TC04 weeks start on Monday', async ({ app }) => {
    const first = app.getByRole('columnheader').first();
    await expect(first).toContainText(/^Mon/i);
  });

  test('SCH-US01-TC05 the chosen view is remembered', async ({ app }) => {
    await viewButton(app, 'Week').click();
    await app.reload();
    await expect(viewButton(app, 'Week')).toHaveAttribute('aria-pressed', 'true');
  });

  test('SCH-US01-TC06 navigation stops at the bounds', async ({ app }) => {
    const next = app.getByRole('button', { name: 'Next' });
    for (let i = 0; i < 120 && (await next.isEnabled()); i++) await next.click();
    await expect(next).toBeDisabled();
    await expect(app.getByRole('button', { name: 'Previous' })).toBeEnabled();
  });

  test('SCH-US01-TC07 arrow keys move between days in the month grid', async ({ app }) => {
    const t = await today(app);
    const cell = monthCell(app, t);
    await cell.focus();
    await app.keyboard.press('ArrowRight');
    const focusedDate = await app.evaluate(() => document.activeElement?.getAttribute('data-date'));
    expect(focusedDate).not.toBe(t);
    expect(focusedDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  test('SCH-US01-TC08 an empty day says so', async ({ app }) => {
    await viewButton(app, 'Day').click();
    await expect(app.getByText('Nothing scheduled').first()).toBeVisible();
    await expect(app.getByRole('button', { name: 'Add task' })).toBeVisible();
  });
});
