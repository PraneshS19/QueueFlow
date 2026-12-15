import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
test('administrator can create, edit and retire services, counters and team accounts', async ({
  page,
}) => {
  const env = Object.fromEntries(
    readFileSync('.env', 'utf8')
      .split(/\r?\n/)
      .filter((x) => x.includes('='))
      .map((x) => [x.slice(0, x.indexOf('=')), x.slice(x.indexOf('=') + 1)]),
  );
  const suffix = Date.now();
  const code = suffix % 17576;
  const prefix = String.fromCharCode(
    65 + Math.floor(code / 676),
    65 + (Math.floor(code / 26) % 26),
    65 + (code % 26),
  );
  await page.goto('/login');
  await page.getByLabel('Work email').fill('admin@queueflow.local');
  await page.getByLabel('Password', { exact: true }).fill(env.SEED_ADMIN_PASSWORD!);
  await page.getByRole('button', { name: 'Sign in to workspace' }).click();
  await expect(page).toHaveURL(/admin$/);
  await page.goto('/admin/services');
  await page.getByRole('button', { name: 'Add service', exact: true }).click();
  await page.getByLabel('Name', { exact: true }).fill(`Test support ${suffix}`);
  await page
    .getByLabel('Description', { exact: true })
    .fill('Disposable browser verification service.');
  await page.getByLabel('Token prefix').fill(prefix);
  await page.getByRole('button', { name: 'Save changes', exact: true }).click();
  const service = page.locator('.management-card').filter({ hasText: `Test support ${suffix}` });
  await expect(service).toBeVisible();
  await service.getByRole('button', { name: 'Edit service' }).click();
  await page.getByLabel('Pause new joins and calls').check();
  await page.getByRole('button', { name: 'Save changes', exact: true }).click();
  await expect(service.getByText('Paused', { exact: true })).toBeVisible();
  await page.goto('/admin/counters');
  await page.getByRole('button', { name: 'Add counter', exact: true }).click();
  await page.getByLabel('Name', { exact: true }).fill(`Test desk ${suffix}`);
  await page
    .getByLabel('Service', { exact: true })
    .selectOption({ label: `Test support ${suffix}` });
  await page.getByRole('button', { name: 'Save changes', exact: true }).click();
  let counter = page.locator('.management-card').filter({ hasText: `Test desk ${suffix}` });
  await expect(counter).toBeVisible();
  await counter.getByRole('button', { name: 'Edit', exact: true }).click();
  await page.getByLabel('Name', { exact: true }).fill(`Edited desk ${suffix}`);
  await page.getByRole('button', { name: 'Save changes', exact: true }).click();
  counter = page.locator('.management-card').filter({ hasText: `Edited desk ${suffix}` });
  await expect(counter).toBeVisible();
  await counter.getByRole('button', { name: 'Remove', exact: true }).click();
  await page.getByRole('button', { name: 'Remove counter', exact: true }).click();
  await expect(counter).toHaveCount(0);
  await page.goto('/admin/staff');
  await page.getByRole('button', { name: 'Add team member' }).click();
  await page.getByLabel('Name', { exact: true }).fill(`Verification member ${suffix}`);
  await page.getByLabel('Work email', { exact: true }).fill(`verify-${suffix}@queueflow.test`);
  await page.getByLabel('Initial password').fill(`Verification-${suffix}!`);
  await page.getByRole('button', { name: 'Save changes', exact: true }).click();
  let row = page.getByRole('row').filter({ hasText: `verify-${suffix}@queueflow.test` });
  await expect(row).toBeVisible();
  await row.getByRole('button', { name: `Edit Verification member ${suffix}` }).click();
  await page.getByLabel('Name', { exact: true }).fill(`Edited member ${suffix}`);
  await page.getByLabel('Role', { exact: true }).selectOption('ADMIN');
  await page.getByRole('button', { name: 'Save changes', exact: true }).click();
  row = page.getByRole('row').filter({ hasText: `verify-${suffix}@queueflow.test` });
  await expect(row).toContainText('ADMIN');
  await row.getByRole('button', { name: `Deactivate Edited member ${suffix}` }).click();
  await page.getByRole('button', { name: 'Deactivate account', exact: true }).click();
  await expect(row).toHaveCount(0);
  await page.goto('/admin/services');
  const retired = page.locator('.management-card').filter({ hasText: `Test support ${suffix}` });
  await retired.getByRole('button', { name: 'Archive service', exact: true }).click();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Archive service', exact: true })
    .click();
  await expect(retired).toHaveCount(0);
});
