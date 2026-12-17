import { expect, type Locator, type Page } from '@playwright/test';

export const display = (page: Page): Locator => page.getByRole('timer', { name: 'Time remaining' });
export const startPause = (page: Page): Locator => page.getByRole('button', { name: /^(Start|Pause)$/ });
export const modeButton = (page: Page, mode: 'Focus' | 'Short Break' | 'Long Break'): Locator =>
  page.getByRole('group', { name: 'Timer mode' }).getByRole('button', { name: mode, exact: true });

/** Sets a numeric timer setting; the input commits on `change`, so blur it. */
export async function setSetting(page: Page, label: 'Focus (min)' | 'Short break (min)' | 'Long break (min)' | 'Daily goal', value: number): Promise<void> {
  const input = page.getByLabel(label);
  await input.fill(String(value));
  await input.blur();
  await expect(input).toHaveValue(String(value));
}

/**
 * Takes control of time so a 25-minute session can finish instantly. Call after signing in and before pressing Start.
 * The timer is timestamp-based (`Date.now()`), so jumping the clock completes the interval on the next tick.
 */
export async function useFakeClock(page: Page): Promise<void> {
  await page.clock.install();
}

/** Finishes the running interval and waits for the UI to settle on the next one. */
export async function finishInterval(page: Page, ms: number): Promise<void> {
  await page.clock.fastForward(ms);
}
