import { test, expect } from '@playwright/test';
test('component preview supports keyboard tabs, forms, calendars and overlays', async ({
  page,
}) => {
  await page.goto('/design-system');
  await page.getByRole('tab', { name: 'Forms & selection' }).click();
  await page.getByLabel('Send a preview confirmation').check();
  await expect(page.getByRole('switch', { name: 'Preview live updates' })).toBeChecked();
  await page.getByLabel('Calendar date', { exact: true }).fill('2026-12-16');
  await expect(page.getByText('Selected: 2026-12-16', { exact: false })).toBeVisible();
  await page.getByRole('tab', { name: 'Overlays & navigation' }).click();
  await page.getByRole('button', { name: 'Open alert', exact: true }).click();
  await expect(page.getByRole('alertdialog')).toBeVisible();
  await page.getByRole('button', { name: 'Confirm action', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('Preview confirmed');
  await page.getByRole('button', { name: 'Open drawer', exact: true }).click();
  await expect(page.getByRole('dialog', { name: 'Navigation drawer' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog', { name: 'Navigation drawer' })).toBeHidden();
  await page.getByRole('button', { name: 'Open popover' }).click();
  await expect(page.getByRole('dialog', { name: 'Open popover' })).toBeVisible();
  await page.keyboard.press('Escape');
  await page.getByRole('tab', { name: 'Tables & empty states' }).click();
  await page.getByRole('button', { name: 'Next', exact: true }).click();
  await expect(page.getByText('Page 2 of 3', { exact: true })).toBeVisible();
});
test('mobile navigation and service selection work from the keyboard', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/services');
  await page.getByRole('radio', { name: /^Admissions / }).press('ArrowRight');
  await expect(page.getByRole('radio', { name: /^Fee payments / })).toHaveAttribute(
    'aria-checked',
    'true',
  );
  await expect(page.getByRole('button', { name: 'Join this queue', exact: true })).toBeInViewport();
  await page.getByRole('button', { name: 'Open navigation' }).click();
  await expect(page.getByRole('dialog', { name: 'Navigation', exact: true })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog', { name: 'Navigation', exact: true })).toBeHidden();
  await page.keyboard.press('Control+k');
  await page.getByRole('combobox', { name: 'Find a page' }).fill('ticket');
  await page.getByRole('combobox', { name: 'Find a page' }).press('Enter');
  await expect(page).toHaveURL(/ticket$/);
});
