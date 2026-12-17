import { test, expect, goTo, logOut, uiLogin, uniqueUser, apiSignup } from '../../fixtures';
import { display, finishInterval, setSetting, startPause, useFakeClock } from '../../fixtures/timer';

test.describe('POM-US03 Timer settings and daily goal', () => {
  test.beforeEach(async ({ app }) => {
    await useFakeClock(app);
    await goTo(app, 'Focus Timer');
  });

  test('POM-US03-TC01 a new Focus length updates the idle display', async ({ app }) => {
    await setSetting(app, 'Focus (min)', 10);
    await expect(display(app)).toHaveText('10:00');
  });

  test('POM-US03-TC02 out-of-range values are clamped', async ({ app }) => {
    const focus = app.getByLabel('Focus (min)');
    await focus.fill('0');
    await focus.blur();
    await expect(focus).toHaveValue('1');
    await focus.fill('500');
    await focus.blur();
    await expect(focus).toHaveValue('120');
    await expect(display(app)).toHaveText('120:00');
  });

  test('POM-US03-TC03 settings persist across a reload', async ({ app }) => {
    await setSetting(app, 'Focus (min)', 30);
    await setSetting(app, 'Short break (min)', 7);
    await setSetting(app, 'Daily goal', 6);
    await app.reload();
    await expect(app.getByLabel('Focus (min)')).toHaveValue('30');
    await expect(app.getByLabel('Short break (min)')).toHaveValue('7');
    await expect(app.getByLabel('Daily goal')).toHaveValue('6');
  });

  test('POM-US03-TC04 settings are per user', async ({ app, request }) => {
    await setSetting(app, 'Focus (min)', 45);
    await logOut(app);
    const other = uniqueUser('timer2');
    await apiSignup(request, other);
    await uiLogin(app, other);
    await goTo(app, 'Focus Timer');
    await expect(app.getByLabel('Focus (min)')).toHaveValue('25');
    await expect(app.getByLabel('Daily goal')).toHaveValue('8');
  });

  test('POM-US03-TC05 the sound switch toggles and persists', async ({ app }) => {
    const sw = app.getByRole('switch', { name: 'Play a sound when time is up' });
    const before = await sw.getAttribute('aria-checked');
    await sw.click();
    const after = await sw.getAttribute('aria-checked');
    expect(after).not.toBe(before);
    await app.reload();
    await expect(app.getByRole('switch', { name: 'Play a sound when time is up' })).toHaveAttribute('aria-checked', after!);
  });

  test('POM-US03-TC06 reaching the goal is announced', async ({ app }) => {
    await setSetting(app, 'Daily goal', 1);
    await setSetting(app, 'Focus (min)', 1);
    await startPause(app).click();
    await finishInterval(app, 61_000);
    await expect(app.getByText('1 of 1 Focus sessions today')).toBeVisible();
    await expect(app.getByText('Goal reached. Nice work.')).toBeVisible();
  });

  test('POM-US03-TC07 editing a duration mid-run does not break the countdown', async ({ app }) => {
    await startPause(app).click();
    await app.clock.runFor(2_000);
    await setSetting(app, 'Short break (min)', 9);
    await app.clock.runFor(2_000);
    await expect(display(app)).not.toHaveText(/NaN/);
    await expect(display(app)).toHaveText(/^2[34]:\d\d$/);
    await expect(startPause(app)).toHaveText(/Pause/);
  });

  test('POM-US03-TC08 clearing a field restores the previous value', async ({ app }) => {
    const input = app.getByLabel('Short break (min)');
    await input.fill('');
    await input.blur();
    await expect(input).toHaveValue('5');
  });
});
