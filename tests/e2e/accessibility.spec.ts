import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { readFileSync } from 'node:fs';
test('core screens meet automated WCAG AA accessibility rules', async ({ page }) => {
  test.setTimeout(120000);
  const env = Object.fromEntries(
    readFileSync('.env', 'utf8')
      .split(/\r?\n/)
      .filter((x) => x.includes('='))
      .map((x) => [x.slice(0, x.indexOf('=')), x.slice(x.indexOf('=') + 1)]),
  );
  for (const path of ['/services', '/ticket', '/login', '/display']) {
    await page.goto(path);
    await expect(page.locator('h1:visible').first()).toBeVisible();
    const result = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze();
    expect(
      result.violations.map((v) => ({
        id: v.id,
        description: v.description,
        nodes: v.nodes.map((n) => n.target),
      })),
    ).toEqual([]);
  }
  await page.goto('/login');
  await page.getByLabel('Work email').fill('admin@queueflow.local');
  await page.getByLabel('Password', { exact: true }).fill(env.SEED_ADMIN_PASSWORD!);
  await page.getByRole('button', { name: 'Sign in to workspace' }).click();
  await expect(page).toHaveURL(/admin$/);
  for (const path of [
    '/admin',
    '/staff',
    '/admin/services',
    '/admin/counters',
    '/admin/staff',
    '/admin/settings',
    '/admin/analytics',
    '/admin/predictions',
  ]) {
    await page.goto(path);
    await expect(page.locator('h1').first()).toBeVisible();
    const result = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze();
    expect(
      result.violations.map((v) => ({
        id: v.id,
        description: v.description,
        nodes: v.nodes.map((n) => n.target),
      })),
    ).toEqual([]);
  }
});
