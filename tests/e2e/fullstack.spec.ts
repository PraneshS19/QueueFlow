import { test, expect, type Page } from '@playwright/test';
import { readFileSync, mkdirSync } from 'node:fs';
const values = Object.fromEntries(
  readFileSync('.env', 'utf-8')
    .split(/\r?\n/)
    .filter((line) => line.includes('='))
    .map((line) => {
      const index = line.indexOf('=');
      return [line.slice(0, index), line.slice(index + 1)];
    }),
);
async function login(page: Page, role: 'staff' | 'admin') {
  await page.goto('/login');
  await page.getByLabel('Work email').fill(`${role}@queueflow.local`);
  await page
    .getByLabel('Password', { exact: true })
    .fill(values[role === 'admin' ? 'SEED_ADMIN_PASSWORD' : 'SEED_STAFF_PASSWORD']!);
  await page.getByRole('button', { name: 'Sign in to workspace' }).click();
  await expect(page).toHaveURL(new RegExp(`/${role}$`));
}
test('real customer and staff lifecycle updates over Socket.IO, persists and appears in admin analytics', async ({
  browser,
}) => {
  test.setTimeout(90000);
  const staffContext = await browser.newContext({
    baseURL: process.env.E2E_BASE_URL || 'http://127.0.0.1:5173',
  });
  const guestContext = await browser.newContext({
    baseURL: process.env.E2E_BASE_URL || 'http://127.0.0.1:5173',
  });
  const adminContext = await browser.newContext({
    baseURL: process.env.E2E_BASE_URL || 'http://127.0.0.1:5173',
  });
  await guestContext.addInitScript(() => {
    const probe = window as typeof window & {
      queueflowAudio: { state: string; frequency: number }[];
    };
    probe.queueflowAudio = [];
    const original = AudioContext.prototype.createOscillator;
    AudioContext.prototype.createOscillator = function () {
      (window as typeof window & { reviewAudioContext: AudioContext }).reviewAudioContext = this;
      const oscillator = original.call(this);
      const start = oscillator.start.bind(oscillator);
      oscillator.start = (when?: number) => {
        probe.queueflowAudio.push({ state: this.state, frequency: oscillator.frequency.value });
        start(when);
      };
      return oscillator;
    };
  });
  const audioCount = () =>
    guest.evaluate(
      () => (window as typeof window & { queueflowAudio: unknown[] }).queueflowAudio.length,
    );
  const staff = await staffContext.newPage();
  const guest = await guestContext.newPage();
  const admin = await adminContext.newPage();
  try {
    await login(admin, 'admin');
    const previous = Number(
      await admin
        .locator('.metric-card')
        .filter({ hasText: 'Completed today' })
        .locator('strong')
        .innerText(),
    );
    await login(staff, 'staff');
    const open = staff.getByRole('button', { name: 'Open counter', exact: true });
    const call = staff.getByRole('button', { name: 'Call next customer' });
    await expect(open.or(call)).toBeVisible();
    if (await open.isVisible()) await open.click();
    await expect(call).toBeVisible();
    await guest.goto('/services');
    await guest.getByRole('button', { name: 'Join this queue', exact: true }).click();
    await expect(guest).toHaveURL(/ticket$/);
    const number = await guest.locator('.ticket-number').innerText();
    await guest.goto('/services');
    // A visitor already holding first place must not be counted ahead of themselves.
    await expect(guest.locator('.summary-estimate strong')).toContainText('0 min');
    await guest.goto('/ticket');
    await guest.reload();
    await expect(guest.locator('.ticket-number')).toHaveText(number);
    await guest.setViewportSize({ width: 390, height: 844 });
    await expect(guest.locator('.digital-ticket')).toHaveCSS('opacity', '1');
    await guest.screenshot({ path: 'docs/design/screenshots/ticket-live-390.png', fullPage: true });
    await staff.screenshot({ path: 'docs/design/screenshots/staff-live.png', fullPage: true });
    await expect(staff.getByText(number, { exact: true })).toBeVisible({ timeout: 5000 });
    await guest.getByRole('button', { name: 'Enable sound notification' }).click();
    await staff.getByRole('button', { name: 'Call next customer' }).click();
    await expect(guest.getByRole('heading', { name: 'It’s your turn!' })).toBeVisible({
      timeout: 5000,
    });
    await expect(guest.getByText('Counter 01', { exact: true })).toBeVisible();
    await expect.poll(audioCount).toBe(1);
    await guest.screenshot({
      path: 'docs/design/screenshots/ticket-called-live.png',
      fullPage: true,
    });
    const visitor = await browser.newPage({
      baseURL: process.env.E2E_BASE_URL || 'http://127.0.0.1:5173',
    });
    try {
      await visitor.goto('/join/admissions');
      // One open desk is occupied with a six-minute service. Nobody else is waiting.
      await expect(visitor.locator('.summary-estimate strong')).toContainText('3 min');
    } finally {
      await visitor.close();
    }
    await staff.getByRole('button', { name: 'Recall token' }).click();
    await expect(guest.getByText(/Called again \(1\)/)).toBeVisible({ timeout: 5000 });
    await expect.poll(audioCount).toBe(2);
    await guest.getByRole('button', { name: 'Sound notification on' }).click();
    await staff.getByRole('button', { name: 'Recall token' }).click();
    await expect(guest.getByText(/Called again \(2\)/)).toBeVisible();
    expect(await audioCount()).toBe(2);
    await guest.getByRole('button', { name: 'Enable sound notification' }).click();
    expect(await audioCount()).toBe(2);
    await staff.getByRole('button', { name: 'Recall token' }).click();
    await expect(guest.getByText(/Called again \(3\)/)).toBeVisible();
    await expect.poll(audioCount).toBe(3);
    expect(
      await guest.evaluate(() =>
        (
          window as typeof window & { queueflowAudio: { state: string; frequency: number }[] }
        ).queueflowAudio.every((event) => event.state === 'running' && event.frequency === 660),
      ),
    ).toBe(true);
    await guest.evaluate(() =>
      (window as typeof window & { reviewAudioContext: AudioContext }).reviewAudioContext.suspend(),
    );
    await staff.getByRole('button', { name: 'Recall token' }).click();
    await expect(guest.getByText(/Called again \(4\)/)).toBeVisible();
    await expect(guest.getByText(/Sound was interrupted by the browser/)).toBeVisible();
    expect(await audioCount()).toBe(3);
    await guest.getByRole('button', { name: 'Enable sound notification' }).click();
    await staff.getByRole('button', { name: 'Recall token' }).click();
    await expect(guest.getByText(/Called again \(5\)/)).toBeVisible();
    await expect.poll(audioCount).toBe(4);
    mkdirSync('docs/design/review-fixes', { recursive: true });
    for (const width of [1440, 390]) {
      await guest.setViewportSize({ width, height: 900 });
      await guest.screenshot({
        path: `docs/design/review-fixes/ticket-recall-${width}.png`,
        fullPage: true,
      });
    }
    await guest.reload();
    await expect(guest.getByText(/Called again \(5\)/)).toBeVisible();
    await expect(guest.getByRole('button', { name: 'Enable sound notification' })).toBeVisible();
    expect(await audioCount()).toBe(0);
    await staff.getByRole('button', { name: 'Start service' }).click();
    await expect(guest.getByRole('heading', { name: 'You’re in good hands.' })).toBeVisible({
      timeout: 5000,
    });
    await staff.getByRole('button', { name: 'Complete service' }).click();
    await expect(
      guest.getByRole('heading', { name: 'All sorted. Go enjoy your day.' }),
    ).toBeVisible({
      timeout: 5000,
    });
    await admin.reload();
    await expect(
      admin.locator('.metric-card').filter({ hasText: 'Completed today' }).locator('strong'),
    ).toHaveText(String(previous + 1));
    await admin.goto('/admin/analytics');
    await expect(
      admin.getByRole('heading', { name: 'Predicted vs actual waiting time' }),
    ).toBeVisible();
    await admin.screenshot({ path: 'docs/design/screenshots/analytics-live.png', fullPage: true });
    await admin.goto('/admin/predictions');
    await expect(admin.getByText('SYNTHETIC EXPERIMENT · NOT OPERATIONAL ACCURACY')).toBeVisible();
    await expect(admin.getByText('random forest', { exact: false }).first()).toBeVisible();
    await guest.goto('/services');
    await guest.getByRole('button', { name: 'Join this queue', exact: true }).click();
    await expect(guest).toHaveURL(/ticket$/);
    await expect(guest.getByRole('heading', { name: 'Your place is saved.' })).toBeVisible();
    await guestContext.setOffline(true);
    await expect(
      guest.getByText(
        'Connection lost. Reconnecting automatically; refreshes continue in the background.',
      ),
    ).toBeVisible();
    await staff.getByRole('button', { name: 'Call next customer' }).click();
    await guestContext.setOffline(false);
    await expect(guest.getByRole('heading', { name: 'It’s your turn!' })).toBeVisible({
      timeout: 5000,
    });
    await staff.getByRole('button', { name: 'No show', exact: true }).click();
    await staff.getByRole('button', { name: 'Mark no-show', exact: true }).click();
    await expect(guest.getByRole('heading', { name: 'We missed you.' })).toBeVisible({
      timeout: 5000,
    });
  } finally {
    await guestContext.setOffline(false);
    const current = await guestContext.request.get('/api/v1/tickets/current');
    if (current.ok()) {
      const ticket = (await current.json()) as { id: string; status: string } | null;
      if (ticket?.status === 'WAITING') {
        const csrf = await guestContext.request.get('/api/v1/auth/csrf');
        await guestContext.request.post('/api/v1/tickets/cancel', {
          headers: { 'X-CSRF-Token': (await csrf.json()).token as string },
          data: {},
        });
      } else if (ticket && ['CALLED', 'SERVING'].includes(ticket.status)) {
        const csrf = await staffContext.request.get('/api/v1/auth/csrf');
        await staffContext.request.post(
          `/api/v1/staff/tokens/${ticket.id}/${ticket.status === 'CALLED' ? 'no-show' : 'complete'}`,
          { headers: { 'X-CSRF-Token': (await csrf.json()).token as string }, data: {} },
        );
      }
    }
    await guestContext.close();
    await staffContext.close();
    await adminContext.close();
  }
});
