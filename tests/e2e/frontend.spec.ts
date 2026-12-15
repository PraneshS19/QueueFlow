import { test, expect } from '@playwright/test';
test('guest ticket recovers, cancellation confirms and unavailable service blocks joining', async ({
  page,
}) => {
  await page.goto('/services');
  await page.getByRole('button', { name: 'Join this queue', exact: true }).click();
  await expect(page).toHaveURL(/ticket/);
  await expect(page.getByText('A-007', { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByText('A-007', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Leave this queue' }).click();
  await page.getByRole('button', { name: 'Keep my place' }).click();
  await expect(page.getByText('A-007', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Leave this queue' }).click();
  await page.getByRole('button', { name: 'Leave queue', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'You’ve left the queue.' })).toBeVisible();
  await page.goto('/join/enquiries');
  await expect(page.getByRole('button', { name: 'Service unavailable' })).toBeDisabled();
});
test('staff lifecycle changes primary action and records completion', async ({ page }) => {
  await page.goto('/login');
  await page.getByLabel('Work email').fill('staff@queueflow.demo');
  await page.getByLabel('Password', { exact: true }).fill('QueueFlowDemo!1');
  await page.getByRole('button', { name: 'Sign in to workspace' }).click();
  await expect(page).toHaveURL(/staff$/);
  await page.getByRole('button', { name: 'Call next customer' }).click();
  await expect(page.locator('.staff-token')).toHaveText('A-001');
  await page.getByRole('button', { name: 'Recall token' }).click();
  await expect(page.getByRole('status')).toContainText('recalled');
  await page.getByRole('button', { name: 'Start service' }).click();
  await page.getByRole('button', { name: 'Complete service' }).click();
  await expect(page.getByRole('button', { name: 'Call next customer' })).toBeVisible();
  await page.goto('/staff/history');
  await expect(page.getByRole('row').filter({ hasText: 'A-001' })).toContainText('COMPLETED');
  await page.goto('/admin');
  await expect(page).toHaveURL(/403/);
});
test('admin management persists service edits', async ({ page }) => {
  await page.goto('/login');
  await page.getByLabel('Work email').fill('admin@queueflow.demo');
  await page.getByLabel('Password', { exact: true }).fill('QueueFlowDemo!1');
  await page.getByRole('button', { name: 'Sign in to workspace' }).click();
  await page.goto('/admin/services');
  await page.getByRole('button', { name: 'Add service', exact: true }).click();
  await page.getByLabel('Name', { exact: true }).fill('Library support');
  await page
    .getByLabel('Description', { exact: true })
    .fill('Library cards and borrowing support.');
  await page.getByLabel('Token prefix').fill('L');
  await page.getByRole('button', { name: 'Save changes', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Library support', exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Library support', exact: true })).toBeVisible();
});
test('required viewports have no horizontal overflow and capture review evidence', async ({
  page,
}) => {
  for (const width of [320, 375, 390, 768, 1024, 1280, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/services');
    await expect(page.getByRole('heading', { name: 'What brings you here?' })).toBeVisible();
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
      .toBe(true);
    await page.screenshot({
      path: `docs/design/screenshots/services-${width}.png`,
      fullPage: true,
    });
  }
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto('/display');
  await expect(page.getByRole('heading', { name: 'Now serving.' })).toBeVisible();
  await page.screenshot({ path: 'docs/design/screenshots/display-1920.png', fullPage: true });
});
