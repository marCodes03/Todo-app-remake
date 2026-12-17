import { test, expect, goTo, profileButton, uniqueUser, apiSignup } from '../../fixtures';

const PAGES = [
  { link: 'Dashboard', path: '/dashboard' },
  { link: 'Kanban Tasks', path: '/kanban' },
  { link: 'Schedule', path: '/calendar' },
  { link: 'Notepad', path: '/notepad' },
  { link: 'Focus Timer', path: '/pomodoro' },
] as const;

const themeToggle = (page: import('@playwright/test').Page) => page.getByRole('button', { name: /^Switch to (dark|light) theme$/ });

test.describe('AUTH-US05 Navigation, sidebar and theme', () => {
  test('AUTH-US05-TC01 sidebar lists the five sections in order', async ({ app }) => {
    const links = app.getByRole('navigation', { name: 'Main navigation' }).getByRole('link');
    await expect(links).toHaveText(PAGES.map((p) => p.link));
  });

  for (const p of PAGES) {
    test(`AUTH-US05-TC02 ${p.link} opens with the right title and a single h1`, async ({ app }) => {
      await goTo(app, p.link);
      await expect(app).toHaveURL(new RegExp(`${p.path}$`));
      await expect(app).toHaveTitle(`${p.link} · Aether`);
      await expect(app.getByRole('heading', { level: 1 })).toHaveCount(1);
      await expect(app.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: p.link })).toHaveAttribute('aria-current', 'page');
    });
  }

  test('AUTH-US05-TC03 / and /analytics redirect to the dashboard', async ({ app }) => {
    await app.goto('/');
    await expect(app).toHaveURL(/\/dashboard$/);
    await app.goto('/analytics');
    await expect(app).toHaveURL(/\/dashboard$/);
  });

  test('AUTH-US05-TC04 the theme toggle flips and survives a reload', async ({ app }) => {
    const html = app.locator('html');
    const before = await html.getAttribute('data-theme');
    await themeToggle(app).click();
    const after = await html.getAttribute('data-theme');
    expect(after).not.toBe(before);
    expect(['light', 'dark']).toContain(after);
    await app.reload();
    await expect(html).toHaveAttribute('data-theme', after!);
    expect(await app.evaluate(() => localStorage.getItem('aether-theme'))).toBe(after);
  });

  test('AUTH-US05-TC05 the theme chosen on /login carries into the app', async ({ page, request }) => {
    const u = uniqueUser('theme');
    await apiSignup(request, u);
    await page.goto('/login');
    await themeToggle(page).click();
    const chosen = await page.locator('html').getAttribute('data-theme');
    await page.getByLabel('Email').fill(u.email);
    await page.getByLabel('Password', { exact: true }).fill(u.password);
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(page.locator('html')).toHaveAttribute('data-theme', chosen!);
  });

  test('AUTH-US05-TC06 collapsed sidebar keeps accessible link names', async ({ app }) => {
    await app.getByRole('button', { name: 'Collapse sidebar' }).click();
    await expect(app.getByRole('button', { name: 'Expand sidebar' })).toBeVisible();
    await app.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: 'Notepad' }).click();
    await expect(app).toHaveURL(/\/notepad$/);
  });

  test('AUTH-US05-TC07 profile menu shows identity and disables Account Settings', async ({ app, user }) => {
    await profileButton(app).click();
    const menu = app.getByRole('menu', { name: 'Account menu' });
    await expect(menu).toContainText(user.name);
    await expect(menu).toContainText(user.email.toLowerCase());
    const settings = menu.getByRole('menuitem', { name: /Account Settings/ });
    await expect(settings).toBeDisabled();
    await expect(settings).toContainText('Soon');
  });
});
