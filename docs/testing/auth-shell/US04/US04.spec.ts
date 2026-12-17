import { test, expect, uiLogin, logOut, profileButton } from '../../fixtures';
import type { Page } from '@playwright/test';

const NEW_PASSWORD = 'Brand-New-Pass9';

async function openModal(page: Page) {
  await profileButton(page).click();
  await page.getByRole('menuitem', { name: 'Change Password' }).click();
  const dialog = page.getByRole('dialog', { name: 'Change password' });
  await expect(dialog).toBeVisible();
  return dialog;
}

async function fillForm(dialog: ReturnType<Page['getByRole']>, current: string, next: string, confirm = next) {
  await dialog.getByLabel('Current password').fill(current);
  await dialog.getByLabel('New password', { exact: true }).fill(next);
  await dialog.getByLabel('Confirm new password').fill(confirm);
  await dialog.getByRole('button', { name: 'Update password' }).click();
}

test.describe('AUTH-US04 Change password', () => {
  test('AUTH-US04-TC01 a valid change shows the success state', async ({ app, user }) => {
    const dialog = await openModal(app);
    await fillForm(dialog, user.password, NEW_PASSWORD);
    await expect(dialog.getByText('Password updated')).toBeVisible();
    await dialog.getByRole('button', { name: 'Done' }).click();
    await expect(dialog).toBeHidden();
    await expect(app).toHaveURL(/\/dashboard$/);
  });

  test('AUTH-US04-TC02 the old password stops working, the new one works', async ({ app, user }) => {
    const dialog = await openModal(app);
    await fillForm(dialog, user.password, NEW_PASSWORD);
    await dialog.getByRole('button', { name: 'Done' }).click();
    await logOut(app);

    await app.getByLabel('Email').fill(user.email);
    await app.getByLabel('Password', { exact: true }).fill(user.password);
    await app.getByRole('button', { name: 'Sign in' }).click();
    await expect(app.getByRole('alert')).toHaveText('Invalid email or password');

    await app.getByLabel('Password', { exact: true }).fill(NEW_PASSWORD);
    await app.getByRole('button', { name: 'Sign in' }).click();
    await expect(app).toHaveURL(/\/dashboard$/);
  });

  test('AUTH-US04-TC03 a wrong current password is rejected', async ({ app }) => {
    const dialog = await openModal(app);
    await fillForm(dialog, 'Not-my-password-1', NEW_PASSWORD);
    await expect(dialog.getByRole('alert')).toContainText('Current password is incorrect');
    await expect(dialog).toBeVisible();
  });

  test('AUTH-US04-TC04 a mismatched confirmation is flagged', async ({ app, user }) => {
    const dialog = await openModal(app);
    await fillForm(dialog, user.password, NEW_PASSWORD, 'Something-else-1');
    await expect(dialog.getByText("Passwords don't match.")).toBeVisible();
  });

  test('AUTH-US04-TC05 the new password must differ from the current one', async ({ app, user }) => {
    const dialog = await openModal(app);
    await fillForm(dialog, user.password, user.password);
    await expect(dialog.getByText('The new password must differ from the current one.')).toBeVisible();
  });

  test('AUTH-US04-TC06 a 7-character new password is rejected', async ({ app, user }) => {
    const dialog = await openModal(app);
    await fillForm(dialog, user.password, 'Abcde12');
    await expect(dialog.getByText('Use at least 8 characters.')).toBeVisible();
  });

  test('AUTH-US04-TC07 other sessions are signed out after a change', async ({ app, user, browser }) => {
    const other = await browser.newContext();
    const otherPage = await other.newPage();
    await uiLogin(otherPage, user);

    const dialog = await openModal(app);
    await fillForm(dialog, user.password, NEW_PASSWORD);
    await dialog.getByRole('button', { name: 'Done' }).click();

    await otherPage.reload();
    await expect(otherPage).toHaveURL(/\/login$/);
    await other.close();
  });

  test('AUTH-US04-TC08 Escape closes the dialog and restores focus', async ({ app }) => {
    const dialog = await openModal(app);
    await app.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(profileButton(app)).toBeFocused();
  });
});
