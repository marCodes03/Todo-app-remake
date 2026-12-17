import { test as base, expect, type APIRequestContext, type Page } from '@playwright/test';

export { expect };

export const API_URL = process.env.API_URL ?? 'http://localhost:4400/api/v1';

export interface TestUser {
  name: string;
  email: string;
  password: string;
}

let counter = 0;

/** A unique, valid user. Unique per call so parallel tests never collide on the email. */
export function uniqueUser(prefix = 'pw'): TestUser {
  const id = `${Date.now().toString(36)}${(counter++).toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  return { name: `PW ${prefix} ${id}`, email: `${prefix}-${id}@e2e.playwright.test`, password: 'Passw0rd!Test' };
}

/** Creates the account through the API (fast, and keeps sign-up UI failures out of unrelated tests). */
export async function apiSignup(request: APIRequestContext, user: TestUser): Promise<void> {
  const res = await request.post(`${API_URL}/auth/signup`, { data: user });
  expect(res.status(), `signup failed: ${await res.text()}`).toBe(201);
}

/** Signs in through the real login form and waits for the app shell. */
export async function uiLogin(page: Page, user: Pick<TestUser, 'email' | 'password'>): Promise<void> {
  await page.goto('/login');
  await page.getByLabel('Email').fill(user.email);
  await page.getByLabel('Password', { exact: true }).fill(user.password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
}

interface Fixtures {
  /** A freshly created account (exists in the API, not signed in anywhere). */
  user: TestUser;
  /** A page already signed in as `user`, sitting on /dashboard. */
  app: Page;
}

export const test = base.extend<Fixtures>({
  user: async ({ request }, use) => {
    const user = uniqueUser();
    await apiSignup(request, user);
    await use(user);
  },
  app: async ({ page, user }, use) => {
    await uiLogin(page, user);
    await use(page);
  },
});

/** The header profile button that opens the account menu. */
export const profileButton = (page: Page) => page.locator('button[aria-haspopup="menu"][aria-controls="profile-menu"]');

/** Opens the account menu and clicks Log out. */
export async function logOut(page: Page): Promise<void> {
  await profileButton(page).click();
  await page.getByRole('menuitem', { name: 'Log out' }).click();
}

/** Opens a page from the sidebar, the way a user would. */
export async function goTo(page: Page, link: 'Dashboard' | 'Kanban Tasks' | 'Schedule' | 'Notepad' | 'Focus Timer'): Promise<void> {
  await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: link }).click();
  await expect(page.getByRole('heading', { level: 1, name: link })).toBeVisible();
}
