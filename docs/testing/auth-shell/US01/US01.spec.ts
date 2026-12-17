import { test, expect, uniqueUser, apiSignup } from '../../fixtures';

test.describe('AUTH-US01 Sign up', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/signup');
  });

  async function fill(page: import('@playwright/test').Page, u: { name: string; email: string; password: string }) {
    await page.getByLabel('Name').fill(u.name);
    await page.getByLabel('Email').fill(u.email);
    await page.getByLabel('Password', { exact: true }).fill(u.password);
  }

  test('AUTH-US01-TC01 valid details create an account and open the dashboard', async ({ page }) => {
    const u = uniqueUser('signup');
    await fill(page, u);
    await page.getByRole('button', { name: 'Create account' }).click();
    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(page.getByRole('button', { name: new RegExp(u.name) })).toBeVisible();
  });

  test('AUTH-US01-TC02 empty form shows errors and stays on the page', async ({ page }) => {
    await page.getByRole('button', { name: 'Create account' }).click();
    await expect(page.getByText('Enter your name (up to 100 characters).')).toBeVisible();
    await expect(page.getByText('Enter a valid email address.')).toBeVisible();
    await expect(page.getByText('Use at least 8 characters.')).toBeVisible();
    await expect(page.getByLabel('Email')).toHaveAttribute('aria-invalid', 'true');
    await expect(page).toHaveURL(/\/signup$/);
  });

  test('AUTH-US01-TC03 password length boundary is 8 characters', async ({ page }) => {
    const u = uniqueUser('len');
    await fill(page, { ...u, password: '1234567' });
    await page.getByRole('button', { name: 'Create account' }).click();
    await expect(page.getByText('Use at least 8 characters.')).toBeVisible();

    await page.getByLabel('Password', { exact: true }).fill('12345678');
    await page.getByRole('button', { name: 'Create account' }).click();
    await expect(page).toHaveURL(/\/dashboard$/);
  });

  test('AUTH-US01-TC04 password byte limit is 72 (multibyte counts as bytes)', async ({ page }) => {
    const u = uniqueUser('bytes');
    // 'é' is 2 bytes in UTF-8: 37 of them = 74 bytes, 36 = 72 bytes.
    await fill(page, { ...u, password: 'é'.repeat(37) });
    await page.getByRole('button', { name: 'Create account' }).click();
    await expect(page.getByText('That password is too long.')).toBeVisible();

    await page.getByLabel('Password', { exact: true }).fill('é'.repeat(36));
    await page.getByRole('button', { name: 'Create account' }).click();
    await expect(page).toHaveURL(/\/dashboard$/);
  });

  test('AUTH-US01-TC05 an already-registered email is rejected', async ({ page, request }) => {
    const u = uniqueUser('dup');
    await apiSignup(request, u);
    await fill(page, u);
    await page.getByRole('button', { name: 'Create account' }).click();
    await expect(page.getByRole('alert')).toContainText('An account with this email already exists');
    await expect(page).toHaveURL(/\/signup$/);
  });

  test('AUTH-US01-TC06 duplicate detection ignores email case', async ({ page, request }) => {
    const u = uniqueUser('case');
    await apiSignup(request, u);
    await fill(page, { ...u, email: u.email.toUpperCase() });
    await page.getByRole('button', { name: 'Create account' }).click();
    await expect(page.getByRole('alert')).toContainText('already exists');
  });

  test('AUTH-US01-TC07 the eye toggle reveals and hides the password', async ({ page }) => {
    const input = page.getByLabel('Password', { exact: true });
    await input.fill('secret-value');
    await expect(input).toHaveAttribute('type', 'password');
    await page.getByRole('button', { name: 'Show password' }).click();
    await expect(input).toHaveAttribute('type', 'text');
    await expect(page.getByRole('button', { name: 'Hide password' })).toHaveAttribute('aria-pressed', 'true');
    await page.getByRole('button', { name: 'Hide password' }).click();
    await expect(input).toHaveAttribute('type', 'password');
  });

  test('AUTH-US01-TC08 a malformed email is rejected', async ({ page }) => {
    const u = uniqueUser('mail');
    await fill(page, { ...u, email: 'not-an-email' });
    await page.getByRole('button', { name: 'Create account' }).click();
    await expect(page.getByText('Enter a valid email address.')).toBeVisible();
  });

  test('AUTH-US01-TC09 no token is stored where scripts can read it', async ({ page }) => {
    const u = uniqueUser('tok');
    await fill(page, u);
    await page.getByRole('button', { name: 'Create account' }).click();
    await expect(page).toHaveURL(/\/dashboard$/);

    const stored = await page.evaluate(() => ({ ls: JSON.stringify({ ...localStorage }), cookie: document.cookie }));
    expect(stored.ls).not.toMatch(/token|eyJ/i);
    expect(stored.cookie).not.toContain('aether_rt');
  });
});
