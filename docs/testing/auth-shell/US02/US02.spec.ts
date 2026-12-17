import { test, expect } from '../../fixtures';

test.describe('AUTH-US02 Log in', () => {
  test('AUTH-US02-TC01 valid credentials open the dashboard', async ({ page, user }) => {
    await page.goto('/login');
    await page.getByLabel('Email').fill(user.email);
    await page.getByLabel('Password', { exact: true }).fill(user.password);
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page).toHaveURL(/\/dashboard$/);
  });

  test('AUTH-US02-TC02 wrong password is rejected', async ({ page, user }) => {
    await page.goto('/login');
    await page.getByLabel('Email').fill(user.email);
    await page.getByLabel('Password', { exact: true }).fill('Wrong-password-1');
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page.getByRole('alert')).toHaveText('Invalid email or password');
    await expect(page).toHaveURL(/\/login$/);
  });

  test('AUTH-US02-TC03 unknown email gives the same message (no enumeration)', async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel('Email').fill('nobody-here@e2e.playwright.test');
    await page.getByLabel('Password', { exact: true }).fill('Whatever-123');
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page.getByRole('alert')).toHaveText('Invalid email or password');
  });

  test('AUTH-US02-TC04 empty form shows inline errors', async ({ page }) => {
    await page.goto('/login');
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page.getByText('Enter a valid email address.')).toBeVisible();
    await expect(page.getByText('Enter your password.')).toBeVisible();
    await expect(page).toHaveURL(/\/login$/);
  });

  test('AUTH-US02-TC05 email is case-insensitive and trimmed', async ({ page, user }) => {
    await page.goto('/login');
    await page.getByLabel('Email').fill(`  ${user.email.toUpperCase()}  `);
    await page.getByLabel('Password', { exact: true }).fill(user.password);
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page).toHaveURL(/\/dashboard$/);
  });

  test('AUTH-US02-TC06 signed-in users are bounced off the guest pages', async ({ app }) => {
    await app.goto('/login');
    await expect(app).not.toHaveURL(/\/login$/);
    await app.goto('/signup');
    await expect(app).not.toHaveURL(/\/signup$/);
  });

  test('AUTH-US02-TC08 the sign-up link goes to /signup', async ({ page }) => {
    await page.goto('/login');
    await page.getByRole('link', { name: 'Create an account' }).click();
    await expect(page).toHaveURL(/\/signup$/);
  });
});
