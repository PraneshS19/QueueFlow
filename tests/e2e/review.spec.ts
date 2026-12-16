import { test, expect, type APIRequestContext } from '@playwright/test';
import { readFileSync, mkdirSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
const env = Object.fromEntries(
  readFileSync('.env', 'utf8')
    .split(/\r?\n/)
    .filter((x) => x.includes('='))
    .map((x) => [x.slice(0, x.indexOf('=')), x.slice(x.indexOf('=') + 1)]),
);
async function mutate(request: APIRequestContext, path: string, data?: unknown, method = 'POST') {
  const csrf = (await (await request.get('/api/v1/auth/csrf')).json()).token;
  const response = await request.fetch('/api/v1' + path, {
    method,
    headers: { 'X-CSRF-Token': csrf },
    data,
  });
  expect(response.ok(), `${method} ${path}`).toBe(true);
  return response;
}
test('fresh service IDs, stale QR links and 200% mobile text retain keyboard access', async ({
  browser,
  baseURL,
}) => {
  const admin = await browser.newContext({ baseURL });
  const visitor = await browser.newContext({ baseURL, viewport: { width: 390, height: 844 } });
  await mutate(admin.request, '/auth/login', {
    email: 'admin@queueflow.local',
    password: env.SEED_ADMIN_PASSWORD,
  });
  const services = (await (await admin.request.get('/api/v1/admin/services')).json()) as {
    id: string;
    name: string;
    description: string;
    prefix: string;
    averageMinutes: number;
    paused: boolean;
  }[];
  const id = 'review-' + randomUUID();
  const desk = id + '-desk';
  const prefix = Array.from(randomUUID().slice(0, 3), (c) =>
    String.fromCharCode(65 + (c.charCodeAt(0) % 26)),
  ).join('');
  let created = false;
  let opened = false;
  const name = 'Student support and accessible document enquiries';
  try {
    for (const service of services)
      await mutate(
        admin.request,
        '/admin/services/' + service.id,
        { ...service, paused: true },
        'PUT',
      );
    await mutate(
      admin.request,
      '/admin/services/' + id,
      {
        name,
        description: 'Disposable independent-review fixture',
        prefix,
        averageMinutes: 6,
        paused: false,
      },
      'PUT',
    );
    created = true;
    await mutate(
      admin.request,
      '/admin/counters/' + desk,
      { name: 'Review desk', serviceId: id },
      'PUT',
    );
    await mutate(admin.request, '/staff/counters/' + desk + '/open', {});
    opened = true;
    const page = await visitor.newPage();
    const views: { serviceIds: string[]; snapshot?: { counters: Record<string, unknown>[] } }[] =
      [];
    page.on('websocket', (socket) => {
      socket.on('framereceived', ({ payload }) => {
        if (typeof payload !== 'string' || !payload.startsWith('42')) return;
        const [event, value] = JSON.parse(payload.slice(2));
        if (event === 'queue:view') views.push(value);
      });
    });
    await page.goto('/services');
    await expect(page.getByRole('radio', { name: new RegExp(name) })).toHaveAttribute(
      'aria-checked',
      'true',
    );
    await expect(page.locator('.selected-service-caption')).toContainText(name);
    await expect(page.getByText('Live updates', { exact: true }).first()).toBeVisible();
    const updatedDescription = 'Updated queue contact details';
    await mutate(
      admin.request,
      '/admin/services/' + id,
      {
        name,
        description: updatedDescription,
        prefix,
        averageMinutes: 6,
        paused: false,
      },
      'PUT',
    );
    await expect(page.getByText(updatedDescription)).toBeVisible();
    expect(
      views.some(
        (view) =>
          view.serviceIds.includes(id) &&
          view.snapshot?.counters.some((counter) => counter.id === desk) &&
          view.snapshot.counters.every((counter) => !Object.hasOwn(counter, 'ownerId')),
      ),
    ).toBe(true);
    await page.goto('/join/no-longer-existing-service');
    const first = page.getByRole('radio').first();
    await expect(first).toHaveAttribute('tabindex', '0');
    await first.focus();
    await page.keyboard.press('ArrowRight');
    await expect(page.getByRole('radio', { checked: true })).toBeFocused();
    await page.goto('/services');
    // A text-only enlargement, rather than scaling a screenshot or reducing the viewport.
    await page.evaluate(() => {
      const elements = [...document.querySelectorAll<HTMLElement>('body *')];
      const sizes = elements.map((el) => parseFloat(getComputedStyle(el).fontSize));
      elements.forEach((el, i) => (el.style.fontSize = `${sizes[i]! * 2}px`));
    });
    await expect(page.getByRole('radio').last()).toBeVisible();
    await page.getByRole('radio').last().scrollIntoViewIfNeeded();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(
      true,
    );
    mkdirSync('docs/design/review-fixes', { recursive: true });
    await page.screenshot({
      path: 'docs/design/review-fixes/services-390-text-200.png',
      fullPage: true,
    });
  } finally {
    if (opened) await mutate(admin.request, '/staff/counters/' + desk + '/close', {});
    if (created) await mutate(admin.request, '/admin/services/' + id, undefined, 'DELETE');
    for (const service of services)
      await mutate(admin.request, '/admin/services/' + service.id, service, 'PUT');
    await visitor.close();
    await admin.close();
  }
});
test('live connections avoid redundant polling and disconnected tickets retain recovery polling', async ({
  page,
}) => {
  test.setTimeout(60000);
  await page.addInitScript(() => {
    const probe = window as typeof window & { reviewSockets: WebSocket[] };
    probe.reviewSockets = [];
    const Native = WebSocket;
    window.WebSocket = class extends Native {
      constructor(url: string | URL, protocols?: string | string[]) {
        super(url, protocols);
        probe.reviewSockets.push(this);
      }
    };
  });
  let reads = 0;
  page.on('request', (request) => {
    if (request.url().endsWith('/api/v1/tickets/current')) reads++;
  });
  await page.goto('/ticket');
  await expect(page.getByText('Live updates', { exact: true }).first()).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'Your next chapter is one ticket away.' }),
  ).toBeVisible();
  await page.waitForTimeout(1000);
  const connectedReads = reads;
  await page.waitForTimeout(16000);
  expect(reads).toBe(connectedReads);
  await page.route('**/socket.io/**', (route) => route.abort());
  await page.evaluate(() =>
    (window as typeof window & { reviewSockets: WebSocket[] }).reviewSockets.forEach((socket) =>
      socket.close(),
    ),
  );
  try {
    await expect(page.getByText('Reconnecting', { exact: true }).first()).toBeVisible();
    await expect.poll(() => reads, { timeout: 15000 }).toBeGreaterThan(connectedReads);
  } finally {
    await page.unroute('**/socket.io/**');
  }
  await expect(page.getByText('Live updates', { exact: true }).first()).toBeVisible();
});
