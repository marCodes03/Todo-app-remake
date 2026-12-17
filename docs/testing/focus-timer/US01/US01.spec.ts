import { test, expect, goTo } from '../../fixtures';
import { display, finishInterval, modeButton, setSetting, startPause, useFakeClock } from '../../fixtures/timer';

const minutes = async (page: import('@playwright/test').Page) => {
  const [m, s] = (await display(page).innerText()).split(':').map(Number);
  return m! * 60 + s!;
};

test.describe('POM-US01 Run a Focus session', () => {
  test.beforeEach(async ({ app }) => {
    await useFakeClock(app);
    await goTo(app, 'Focus Timer');
  });

  test('POM-US01-TC01 opens in Focus mode at 25:00', async ({ app }) => {
    await expect(display(app)).toHaveText('25:00');
    await expect(startPause(app)).toHaveText(/Start/);
    await expect(modeButton(app, 'Focus')).toHaveAttribute('aria-pressed', 'true');
  });

  test('POM-US01-TC02 Pause freezes and Start resumes', async ({ app }) => {
    await startPause(app).click();
    await expect(startPause(app)).toHaveText(/Pause/);
    await app.clock.runFor(5_000);
    await startPause(app).click();
    const frozen = await minutes(app);
    expect(frozen).toBeLessThanOrEqual(25 * 60 - 4);
    await app.clock.runFor(10_000);
    expect(await minutes(app)).toBe(frozen);
    await startPause(app).click();
    await app.clock.runFor(3_000);
    expect(await minutes(app)).toBeLessThan(frozen);
  });

  test('POM-US01-TC03 Reset restores the full duration', async ({ app }) => {
    await startPause(app).click();
    await app.clock.runFor(30_000);
    await app.getByRole('button', { name: 'Reset timer' }).click();
    await expect(display(app)).toHaveText('25:00');
    await expect(startPause(app)).toHaveText(/Start/);
  });

  test('POM-US01-TC04 time keeps passing while the user is on another page', async ({ app }) => {
    await startPause(app).click();
    await goTo(app, 'Kanban Tasks');
    await app.clock.fastForward(2 * 60_000);
    await goTo(app, 'Focus Timer');
    expect(await minutes(app)).toBeLessThanOrEqual(25 * 60 - 115);
    expect(await minutes(app)).toBeGreaterThan(22 * 60);
  });

  test('POM-US01-TC05 the tab title shows the remaining time while running', async ({ app }) => {
    await startPause(app).click();
    await app.clock.runFor(1_000);
    await expect(app).toHaveTitle(/^\(2[45]:\d\d\) /);
  });

  test('POM-US01-TC06 finishing Focus moves to Short Break and counts the session', async ({ app }) => {
    await setSetting(app, 'Focus (min)', 1);
    await startPause(app).click();
    await finishInterval(app, 61_000);
    await expect(modeButton(app, 'Short Break')).toHaveAttribute('aria-pressed', 'true');
    await expect(app.getByText('1 of 8 Focus sessions today')).toBeVisible();
    await expect(startPause(app)).toHaveText(/Start/);
  });

  test('POM-US01-TC07 a running timer survives a reload', async ({ app }) => {
    await startPause(app).click();
    await app.clock.runFor(2_000);
    await app.reload();
    await expect(startPause(app)).toHaveText(/Pause/);
    expect(await minutes(app)).toBeLessThan(25 * 60);
  });

  test('POM-US01-TC08 Start/Pause works from the keyboard', async ({ app }) => {
    await startPause(app).focus();
    await app.keyboard.press('Enter');
    await expect(startPause(app)).toHaveText(/Pause/);
    await app.keyboard.press('Space');
    await expect(startPause(app)).toHaveText(/Start/);
  });
});
