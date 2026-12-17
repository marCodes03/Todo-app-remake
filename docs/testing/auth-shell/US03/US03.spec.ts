import { test, expect, uiLogin, uniqueUser, apiSignup, goTo, logOut } from '../../fixtures';
import { addTask, card } from '../../fixtures/board';

test.describe('AUTH-US03 Session, guards and logout', () => {
  test('AUTH-US03-TC01 a reload keeps the user signed in', async ({ app }) => {
    await app.reload();
    await expect(app).toHaveURL(/\/dashboard$/);
    await expect(app.locator('button[aria-haspopup="menu"]')).toBeVisible();
  });

  test('AUTH-US03-TC02 anonymous visitors are sent to /login', async ({ page }) => {
    await page.goto('/kanban');
    await expect(page).toHaveURL(/\/login$/);
  });

  test('AUTH-US03-TC03 Log out returns to /login', async ({ app }) => {
    await logOut(app);
    await expect(app).toHaveURL(/\/login$/);
  });

  test('AUTH-US03-TC04 after logout a reload or deep link does not restore the session', async ({ app }) => {
    await logOut(app);
    await expect(app).toHaveURL(/\/login$/);
    await app.reload();
    await expect(app).toHaveURL(/\/login$/);
    await app.goto('/notepad');
    await expect(app).toHaveURL(/\/login$/);
  });

  test('AUTH-US03-TC05 a second account in the same browser sees none of the first one\'s data', async ({ app, request }) => {
    await goTo(app, 'Kanban Tasks');
    await addTask(app, { title: 'Private to user A' });
    await logOut(app);

    const b = uniqueUser('other');
    await apiSignup(request, b);
    await uiLogin(app, b);
    await goTo(app, 'Kanban Tasks');
    await expect(app.getByRole('heading', { name: 'Your board is empty' })).toBeVisible();
    await expect(card(app, 'Private to user A')).toHaveCount(0);
  });

  test('AUTH-US03-TC06 the profile menu closes on Escape and restores focus', async ({ app }) => {
    const trigger = app.locator('button[aria-haspopup="menu"]');
    await trigger.click();
    await expect(app.getByRole('menu', { name: 'Account menu' })).toBeVisible();
    await app.keyboard.press('Escape');
    await expect(app.getByRole('menu', { name: 'Account menu' })).toBeHidden();
    await expect(trigger).toBeFocused();
  });

  test('AUTH-US03-TC07 an unknown URL falls back to the app', async ({ app }) => {
    await app.goto('/definitely-not-a-page');
    await expect(app).toHaveURL(/\/dashboard$/);
  });
});
