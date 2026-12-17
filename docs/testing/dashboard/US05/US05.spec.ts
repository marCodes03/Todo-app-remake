import { test, expect, goTo } from '../../fixtures';
import { logFocusSessions, streakCard } from '../../fixtures/dashboard';
import { useFakeClock } from '../../fixtures/timer';

test.describe('DASH-US05 Focus streak', () => {
  test('DASH-US05-TC01 a new account has no streak', async ({ app }) => {
    await expect(streakCard(app).getByRole('heading', { name: 'Focus streak' })).toBeVisible();
    await expect(streakCard(app)).toContainText(/0\s*days/);
    await expect(streakCard(app)).toContainText('Complete a focus session to start a streak.');
    await expect(streakCard(app).getByRole('link', { name: 'Start a focus session' })).toBeVisible();
  });

  test('DASH-US05-TC02 a Focus session today starts the streak', async ({ app }) => {
    await useFakeClock(app);
    await logFocusSessions(app, 1);
    await expect(streakCard(app)).toContainText(/1\s*day(?!s)/);
    await expect(streakCard(app)).toContainText("Today's session is done. Keep it going tomorrow.");
    await expect(streakCard(app).getByRole('link', { name: 'Start a focus session' })).toHaveCount(0);
  });

  test('DASH-US05-TC03 skipping does not count', async ({ app }) => {
    await goTo(app, 'Focus Timer');
    await app.getByRole('button', { name: 'Skip to next interval' }).click();
    await goTo(app, 'Dashboard');
    await expect(streakCard(app)).toContainText(/0\s*days/);
  });

  test('DASH-US05-TC04 the hint is a polite status message', async ({ app }) => {
    await expect(streakCard(app).getByRole('status')).toContainText('start a streak');
  });

  test('DASH-US05-TC07 the start link opens the timer', async ({ app }) => {
    await streakCard(app).getByRole('link', { name: 'Start a focus session' }).click();
    await expect(app).toHaveURL(/\/pomodoro$/);
  });
});
