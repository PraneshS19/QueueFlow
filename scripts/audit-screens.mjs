import { chromium } from '@playwright/test';
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
const environment = Object.fromEntries(
  readFileSync(process.env.AUDIT_ENV_FILE || '.env', 'utf8')
    .split(/\r?\n/)
    .filter((line) => line.includes('='))
    .map((line) => [line.slice(0, line.indexOf('=')), line.slice(line.indexOf('=') + 1)]),
);
const baseURL = process.env.E2E_BASE_URL || 'http://localhost:5173';
const stage = process.env.AUDIT_STAGE || 'after';
const auditService = process.env.AUDIT_SERVICE_ID || 'admissions';
const directory = `docs/design/audit/${stage}`;
mkdirSync(directory, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.E2E_EXECUTABLE_PATH });
const manifest = [];
async function csrf(context) {
  return (await (await context.request.get('/api/v1/auth/csrf')).json()).token;
}
async function login(context, role) {
  const response = await context.request.post('/api/v1/auth/login', {
    headers: { 'X-CSRF-Token': await csrf(context) },
    data: {
      email: `${role}@queueflow.local`,
      password: environment[role === 'admin' ? 'SEED_ADMIN_PASSWORD' : 'SEED_STAFF_PASSWORD'],
    },
  });
  if (!response.ok()) throw Error(`Audit ${role} login failed (${response.status()}).`);
}
const guest = await browser.newContext({ baseURL, reducedMotion: 'reduce' });
const staff = await browser.newContext({ baseURL, reducedMotion: 'reduce' });
const admin = await browser.newContext({ baseURL, reducedMotion: 'reduce' });
try {
  await login(staff, 'staff');
  await login(admin, 'admin');
  const response = await guest.request.post('/api/v1/queues/join', {
    headers: { 'X-CSRF-Token': await csrf(guest) },
    data: { serviceId: auditService, idempotencyKey: crypto.randomUUID() },
  });
  if (!response.ok()) throw Error(`Open Admissions for screenshot audit (${response.status()}).`);
  const groups = [
    [
      guest,
      [
        '/',
        '/services',
        `/join/${auditService}`,
        '/ticket',
        '/login',
        '/display',
        '/403',
        '/error',
        '/not-found',
      ],
    ],
    [staff, ['/staff', '/staff/counters', '/staff/queue', '/staff/history']],
    [
      admin,
      [
        '/admin',
        '/admin/queues',
        '/admin/services',
        '/admin/counters',
        '/admin/staff',
        '/admin/analytics',
        '/admin/predictions',
        '/admin/qr-codes',
        '/admin/settings',
      ],
    ],
  ];
  if (process.env.AUDIT_DESIGN_SYSTEM_URL)
    groups.push([
      await browser.newContext({
        baseURL: process.env.AUDIT_DESIGN_SYSTEM_URL,
        reducedMotion: 'reduce',
      }),
      ['/design-system'],
    ]);
  for (const [context, routes] of groups) {
    const page = await context.newPage();
    for (const width of [1440, 768, 390]) {
      await page.setViewportSize({ width, height: width === 390 ? 844 : 1000 });
      for (const route of routes) {
        await page.goto(route);
        await page.locator('h1:visible, h2:visible').first().waitFor();
        await page.getByText('Loading your queue…', { exact: true }).waitFor({ state: 'hidden' });
        await page.evaluate(() => document.fonts.ready);
        if (new URL(page.url()).pathname !== route)
          throw Error(`Audit navigation redirected ${route}; capture is not valid evidence.`);
        await page
          .getByText('Live updates', { exact: true })
          .first()
          .waitFor({ state: 'attached' });
        const name = `${route === '/' ? 'home' : route.slice(1).replaceAll('/', '-')}-${width}`;
        await page.screenshot({
          path: `${directory}/${name}.png`,
          fullPage: true,
          animations: 'disabled',
        });
        const controls = await page.locator('button, a, input, select').evaluateAll((elements) =>
          elements.map((element) => ({
            tag: element.tagName,
            name:
              element.getAttribute('aria-label') ||
              element.textContent?.trim() ||
              element.getAttribute('name'),
            disabled: element.disabled || element.getAttribute('aria-disabled') === 'true',
          })),
        );
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth > innerWidth,
        );
        manifest.push({
          route,
          origin: new URL(page.url()).origin,
          width,
          file: `${name}.png`,
          overflow,
          controls,
        });
        if (overflow) console.warn(`Overflow: ${route} at ${width}`);
        if (overflow && stage === 'after')
          throw Error(`Refined layout overflow: ${route} at ${width}`);
      }
    }
    await page.close();
  }
} finally {
  const response = await guest.request.post('/api/v1/tickets/cancel', {
    headers: { 'X-CSRF-Token': await csrf(guest) },
    data: {},
  });
  if (!response.ok()) console.warn('Screenshot ticket cleanup requires inspection.');
  await browser.close();
  writeFileSync(`${directory}/manifest.json`, JSON.stringify(manifest, null, 2));
}
console.info(
  `Captured ${manifest.length} actual page screenshots with control inventory (${stage}).`,
);
