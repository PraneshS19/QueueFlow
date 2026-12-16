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
  const menu = page.getByRole('button', { name: 'Open navigation' });
  await menu.click();
  await expect(page.getByRole('dialog', { name: 'Navigation', exact: true })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog', { name: 'Navigation', exact: true })).toBeHidden();
  await expect(menu).toBeFocused();
  await page.keyboard.press('Control+k');
  await page.getByRole('combobox', { name: 'Find a page' }).fill('ticket');
  await page.getByRole('combobox', { name: 'Find a page' }).press('Enter');
  await expect(page).toHaveURL(/ticket$/);
});

test('service cards stack during scrolling and respect reduced motion', async ({ page }) => {
  await page.setViewportSize({ width: 1275, height: 686 });
  await page.goto('/services');
  const cards = page.getByRole('radiogroup', { name: 'Choose a service' }).getByRole('radio');
  await expect(cards.first()).toBeVisible();
  await expect(page.locator('.service-total')).toHaveCount(0);
  const secondStart = await cards.nth(1).evaluate((card) => card.getBoundingClientRect().top);
  await page.evaluate((top) => window.scrollTo({ top, behavior: 'instant' }), secondStart);
  await expect
    .poll(() => cards.first().evaluate((card) => card.getBoundingClientRect().top))
    .toBe(12);
  await expect
    .poll(() => cards.nth(1).evaluate((card) => card.getBoundingClientRect().top))
    .toBe(64);
  await cards.nth(1).hover();
  await expect(cards.nth(1)).toHaveCSS('translate', '0px -3px');
  await cards.nth(1).click();
  await expect(page.locator('.selected-service-caption')).toContainText('Fee payments');
  await cards.nth(1).press('ArrowLeft');
  await expect(cards.first()).toBeFocused();
  await expect(cards.first()).toHaveAttribute('aria-checked', 'true');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(cards.first()).toHaveCSS('position', 'relative');
  await expect(cards.first()).toHaveCSS('translate', 'none');
});
