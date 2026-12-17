import { test, expect, goTo, logOut, uiLogin, uniqueUser, apiSignup } from '../../fixtures';
import { addTask } from '../../fixtures/board';
import { kpi, priorityCard, streakCard, weekCard } from '../../fixtures/dashboard';

test.describe('DASH-US06 Local, private, accessible', () => {
  test('DASH-US06-TC01 the dashboard makes no data API calls', async ({ app }) => {
    const calls: string[] = [];
    app.on('request', (r) => {
      if (/\/api\/v1\/(tasks|notes|pomodoros|analytics|ai)/.test(r.url())) calls.push(r.url());
    });
    await goTo(app, 'Kanban Tasks');
    await addTask(app, { title: 'Local only' });
    await goTo(app, 'Dashboard');
    await goTo(app, 'Notepad');
    await goTo(app, 'Dashboard');
    expect(calls).toEqual([]);
  });

  test('DASH-US06-TC02 the dashboard works with the API unreachable', async ({ app }) => {
    await goTo(app, 'Kanban Tasks');
    await addTask(app, { title: 'Offline task', status: 'Done' });
    await app.route('**/api/**', (route) => route.abort());
    await goTo(app, 'Dashboard'); // client-side navigation, no reload
    await expect(kpi(app, 'Completion rate')).toContainText('100%');
  });

  test('DASH-US06-TC03 another account sees only its own numbers', async ({ app, request }) => {
    await goTo(app, 'Kanban Tasks');
    await addTask(app, { title: 'Mine', status: 'Done' });
    await logOut(app);
    const other = uniqueUser('dash2');
    await apiSignup(request, other);
    await uiLogin(app, other);
    await expect(kpi(app, 'Completion rate')).toContainText('—');
    await expect(priorityCard(app)).toContainText('No tasks yet.');
  });

  test('DASH-US06-TC04 chart tooltips appear on keyboard focus', async ({ app }) => {
    const bar = weekCard(app).getByRole('img').first();
    await bar.focus();
    await expect(bar).toBeFocused();
    // The tooltip element is the component's `.tip`; it renders for the focused bar.
    await expect(weekCard(app).locator('.tip')).toBeVisible();
  });

  test('DASH-US06-TC05 both themes render every section', async ({ app }) => {
    for (let i = 0; i < 2; i++) {
      await expect(kpi(app, 'Notes')).toBeVisible();
      await expect(weekCard(app)).toBeVisible();
      await expect(streakCard(app)).toBeVisible();
      await expect(priorityCard(app)).toBeVisible();
      await app.getByRole('button', { name: /^Switch to (dark|light) theme$/ }).click();
    }
  });

  test('DASH-US06-TC06 no horizontal scroll at phone width', async ({ app }) => {
    await app.setViewportSize({ width: 375, height: 800 });
    await expect(kpi(app, 'Notes')).toBeVisible();
    const overflow = await app.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(1);
  });
});
