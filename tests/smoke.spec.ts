import { test, expect } from '@playwright/test';

test('home loads with no errors and every anchor lands', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Dock to');
  for (const href of await page.locator('a[href^="#"]').evaluateAll((as) => as.map((a) => a.getAttribute('href')!))) {
    if (href.length > 1) await expect(page.locator(href)).toHaveCount(1);
  }
  expect(errors).toEqual([]);
});

test('no sideways scroll at any width', async ({ page }) => {
  await page.goto('/');
  for (const y of [0, 0.25, 0.5, 0.75, 1]) {
    await page.evaluate((f) => window.scrollTo(0, document.body.scrollHeight * f), y);
    const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(over).toBeLessThanOrEqual(0);
  }
});

test('the dossier follows the terminal you pick', async ({ page }) => {
  await page.goto('/#network');
  const buttons = page.locator('[data-site]');
  await buttons.nth(1).click();
  await expect(buttons.nth(1)).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#dossier-name')).toHaveText((await buttons.nth(1).textContent())!.trim());
});

test('reduced motion shows the still chain', async ({ page }, info) => {
  test.skip(info.project.name !== 'reduced-motion');
  await page.goto('/');
  await expect(page.locator('html')).not.toHaveClass(/motion-ok/);
  await expect(page.locator('.chain-art svg').first()).toBeVisible();
});

test('404 page', async ({ page }) => {
  const res = await page.goto('/no-such-page');
  expect(res?.status()).toBe(404);
  await expect(page.getByRole('link', { name: 'Back to Starports' })).toBeVisible();
});
