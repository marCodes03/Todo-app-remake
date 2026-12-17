import { test, expect, goTo } from '../../fixtures';
import { display, finishInterval, modeButton, setSetting, startPause, useFakeClock } from '../../fixtures/timer';

test.describe('POM-US02 Modes, Skip and the long-break cycle', () => {
  test.beforeEach(async ({ app }) => {
    await useFakeClock(app);
    await goTo(app, 'Focus Timer');
  });

  test('POM-US02-TC01 each mode shows its default duration', async ({ app }) => {
    await modeButton(app, 'Short Break').click();
    await expect(display(app)).toHaveText('05:00');
    await modeButton(app, 'Long Break').click();
    await expect(display(app)).toHaveText('15:00');
    await modeButton(app, 'Focus').click();
    await expect(display(app)).toHaveText('25:00');
    await expect(modeButton(app, 'Focus')).toHaveAttribute('aria-pressed', 'true');
  });

  test('POM-US02-TC02 switching mode stops a running countdown', async ({ app }) => {
    await startPause(app).click();
    await modeButton(app, 'Short Break').click();
    await expect(display(app)).toHaveText('05:00');
    await expect(startPause(app)).toHaveText(/Start/);
  });

  test('POM-US02-TC03 the 4th Focus is followed by a Long Break', async ({ app }) => {
    await setSetting(app, 'Focus (min)', 1);
    await setSetting(app, 'Short break (min)', 1);
    for (let i = 1; i <= 3; i++) {
      await startPause(app).click(); // Focus
      await finishInterval(app, 61_000);
      await expect(modeButton(app, 'Short Break')).toHaveAttribute('aria-pressed', 'true');
      await startPause(app).click(); // Short break
      await finishInterval(app, 61_000);
      await expect(modeButton(app, 'Focus')).toHaveAttribute('aria-pressed', 'true');
    }
    await startPause(app).click();
    await finishInterval(app, 61_000);
    await expect(modeButton(app, 'Long Break')).toHaveAttribute('aria-pressed', 'true');
    await expect(display(app)).toHaveText('15:00');

    await startPause(app).click();
    await finishInterval(app, 15 * 60_000 + 1_000);
    await expect(modeButton(app, 'Focus')).toHaveAttribute('aria-pressed', 'true');
  });

  test('POM-US02-TC04 Skip moves on without crediting a session', async ({ app }) => {
    await app.getByRole('button', { name: 'Skip to next interval' }).click();
    await expect(modeButton(app, 'Short Break')).toHaveAttribute('aria-pressed', 'true');
    await expect(app.getByText('0 of 8 Focus sessions today')).toBeVisible();
  });

  test('POM-US02-TC05 finishing a break does not count toward the goal', async ({ app }) => {
    await setSetting(app, 'Short break (min)', 1);
    await modeButton(app, 'Short Break').click();
    await startPause(app).click();
    await finishInterval(app, 61_000);
    await expect(modeButton(app, 'Focus')).toHaveAttribute('aria-pressed', 'true');
    await expect(app.getByText('0 of 8 Focus sessions today')).toBeVisible();
  });
});
