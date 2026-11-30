import { test, expect } from '@playwright/test';

test('home loads with no errors and every anchor lands', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Dock to');
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', 'https://starports.ai/');
  for (const href of await page.locator('a[href^="#"]').evaluateAll((as) => as.map((a) => a.getAttribute('href')!))) {
    if (href.length > 1) await expect(page.locator(href)).toHaveCount(1);
  }
  expect(errors).toEqual([]);
});

test('no sideways scroll at any width', async ({ page }) => {
  await page.goto('/');
  for (const y of [0, 0.25, 0.5, 0.75, 1]) {
    await page.evaluate((f) => window.scrollTo({ top: document.body.scrollHeight * f, behavior: 'instant' }), y);
    const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(over).toBeLessThanOrEqual(0);
  }
});

test('the dossier follows the terminal you pick', async ({ page }) => {
  await page.goto('/#network');
  const terminals = page.locator('[data-site]');
  for (const terminal of await terminals.all()) {
    const name = (await terminal.textContent())!.trim();
    await terminal.click();
    await expect(terminal).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#dossier-name')).toHaveText(name);
    await expect(page.locator('.chart .site[aria-pressed="true"]')).toHaveAttribute('data-name', name);
  }

  const marker = page.locator('.chart .site[role="button"]').first();
  await marker.focus();
  await page.keyboard.press('Space');
  await expect(marker).toHaveAttribute('aria-pressed', 'true');
  const name = (await marker.getAttribute('data-name'))!;
  await expect(page.locator('#dossier-name')).toHaveText(name);
  await expect(page.locator('[data-site][aria-pressed="true"]')).toHaveText(name);
});

test('every cargo stage can be reached and the animated route tracks it', async ({ page }, info) => {
  await page.goto('/#step-berth');
  const chain = page.locator('[data-chain]');
  const animated = info.project.name !== 'reduced-motion';
  if (animated) await expect(chain).toHaveAttribute('data-chain-ready', '');

  const stops = page.locator('[data-tick]');
  await expect(stops).toHaveCount(6);
  for (const stop of await stops.all()) {
    const target = (await stop.getAttribute('href'))!;
    await stop.click();
    await expect(page).toHaveURL(new RegExp(target + '$'));
    await expect(page.locator(target).getByRole('heading')).toBeInViewport();
    if (animated) await expect(stop).toHaveAttribute('aria-current', 'step');
  }
});

test('wide navigation marks the active section', async ({ page }, info) => {
  test.skip(info.project.name === 'phone');
  await page.goto('/#terminals');
  const nav = page.getByRole('navigation', { name: 'Primary', exact: true });
  await expect(nav.getByRole('link', { name: 'Terminals' })).toHaveAttribute('aria-current', 'location');
  await nav.getByRole('link', { name: 'Network' }).click();
  await expect(nav.getByRole('link', { name: 'Network' })).toHaveAttribute('aria-current', 'location');
});

test('mobile menu closes with Escape and after choosing a section', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone');
  await page.goto('/');
  const menu = page.locator('[data-nav-disclosure]');
  const summary = menu.locator('summary');
  await summary.click();
  await expect(menu).toHaveAttribute('open', '');
  await page.keyboard.press('Escape');
  await expect(menu).not.toHaveAttribute('open', '');
  await expect(summary).toBeFocused();
  await summary.click();
  await menu.getByRole('link', { name: 'Network' }).click();
  await expect(menu).not.toHaveAttribute('open', '');
  await expect(page).toHaveURL(/#network$/);
});

test('motion can be paused and responds to system preferences while open', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop');
  await page.goto('/');
  const root = page.locator('html');
  const toggle = page.locator('[data-motion-toggle]');
  await toggle.click();
  await expect(root).toHaveAttribute('data-motion', 'paused');
  await expect(toggle).toHaveText('Play motion');
  await expect(root).toHaveCSS('scroll-behavior', 'auto');
  await toggle.click();
  await expect(toggle).toHaveText('Pause motion');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(toggle).toBeHidden();
  await expect(page.locator('.chain-art svg').first()).toBeVisible();
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await expect(toggle).toBeVisible();
  await expect(page.locator('.chain-art svg').first()).toBeHidden();
});

test('cargo illustrations remain when the animation canvas is unavailable', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop');
  await page.addInitScript(() => {
    const getContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, ...args: unknown[]) {
      return this.hasAttribute('data-diorama') ? null : Reflect.apply(getContext, this, args);
    };
  });
  await page.goto('/#journey');
  await expect(page.locator('[data-chain]')).not.toHaveAttribute('data-chain-ready', '');
  await expect(page.locator('.chain-art svg').first()).toBeVisible();
  await page.locator('[data-tick]').last().click();
  await expect(page).toHaveURL(/#step-orbit$/);
  await expect(page.locator('#step-orbit').getByRole('heading')).toBeInViewport();
});

test('mobile visitors can navigate the site without JavaScript', async ({ browser, baseURL }, info) => {
  test.skip(info.project.name !== 'phone');
  const page = await browser.newPage({ baseURL, javaScriptEnabled: false, viewport: { width: 390, height: 844 } });
  try {
    await page.goto('/');
    const menu = page.locator('[data-nav-disclosure]');
    await menu.locator('summary').click();
    const network = menu.getByRole('link', { name: 'Network' });
    await expect(network).toBeVisible();
    await network.click();
    await expect(page).toHaveURL(/#network$/);
    await menu.locator('summary').click();
    await page.locator('[data-site]').nth(1).click();
    await expect(page.locator('#dossier-starbase-texas')).toBeInViewport();
    await page.locator('[data-tick]').last().click();
    await expect(page).toHaveURL(/#step-orbit$/);
    await expect(page.locator('#step-orbit .chain-art svg')).toBeVisible();
  } finally {
    await page.close();
  }
});

test('contact destinations preserve the original address', async ({ page }) => {
  await page.goto('/#contact');
  await expect(page.locator('[data-cta="contact"]')).toHaveAttribute('href', 'mailto:contact@starports.ai');
  const routes = page.locator('#contact .routes a');
  await expect(routes).toHaveCount(6);
  for (const route of await routes.all()) {
    await expect(route).toHaveAttribute('href', /^mailto:contact@starports\.ai\?subject=./);
  }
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
  await page.getByRole('link', { name: 'Back to Starports' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Dock to');
});
