import { test, expect, type BrowserContext } from '@playwright/test';
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { randomUUID, createHash } from 'node:crypto';
const env = Object.fromEntries(
  readFileSync('.env', 'utf8')
    .split(/\r?\n/)
    .filter((line) => line.includes('='))
    .map((line) => [line.slice(0, line.indexOf('=')), line.slice(line.indexOf('=') + 1)]),
);
async function mutate(context: BrowserContext, path: string, data: unknown, method = 'POST') {
  const token = (await (await context.request.get('/api/v1/auth/csrf')).json()).token as string;
  return context.request.fetch(`/api/v1${path}`, {
    method,
    headers: { 'X-CSRF-Token': token },
    data,
  });
}
async function login(context: BrowserContext, email: string, password: string) {
  expect((await mutate(context, '/auth/login', { email, password })).ok()).toBe(true);
}

test('five customers and two staff desks preserve FIFO, ownership and reconnect state', async ({
  browser,
  baseURL,
}) => {
  test.setTimeout(120000);
  const admin = await browser.newContext({ baseURL });
  const staff = await Promise.all([0, 1].map(() => browser.newContext({ baseURL })));
  const customers = await Promise.all(
    Array.from({ length: 5 }, () => browser.newContext({ baseURL })),
  );
  const serviceId = randomUUID(),
    desks = [randomUUID(), randomUUID()];
  const prefix = Array.from({ length: 3 }, () =>
    String.fromCharCode(65 + Math.floor(Math.random() * 26)),
  ).join('');
  const suffix = randomUUID().slice(0, 8);
  const names = [`Audit desk one ${suffix}`, `Audit desk two ${suffix}`];
  const password = `Audit-only-${randomUUID()}!`;
  const users: string[] = [];
  await login(admin, 'admin@queueflow.local', env.SEED_ADMIN_PASSWORD!);
  try {
    expect(
      (
        await mutate(
          admin,
          `/admin/services/${serviceId}`,
          {
            name: `Audit reception ${suffix}`,
            description: 'Independent browser audit fixture',
            prefix,
            averageMinutes: 5,
            paused: false,
          },
          'PUT',
        )
      ).ok(),
    ).toBe(true);
    for (let index = 0; index < 2; index++) {
      expect(
        (
          await mutate(
            admin,
            `/admin/counters/${desks[index]}`,
            { name: names[index], serviceId },
            'PUT',
          )
        ).ok(),
      ).toBe(true);
      const email = `audit-${suffix}-${index}@queueflow.test`;
      expect(
        (
          await mutate(admin, '/admin/staff', {
            name: `Audit teammate ${suffix} ${index}`,
            email,
            password,
            role: 'STAFF',
          })
        ).ok(),
      ).toBe(true);
      const team = (await (await admin.request.get('/api/v1/admin/staff')).json()) as {
        id: string;
        email: string;
      }[];
      users.push(team.find((user) => user.email === email)!.id);
      await login(staff[index]!, email, password);
    }
    const staffPages = await Promise.all(staff.map((context) => context.newPage()));
    for (let index = 0; index < 2; index++) {
      await staffPages[index]!.goto('/staff');
      await staffPages[index]!.getByLabel('Select counter').selectOption(desks[index]!);
      await staffPages[index]!.getByRole('button', { name: 'Open counter', exact: true }).click();
      await expect(
        staffPages[index]!.getByRole('button', { name: 'Call next customer', exact: true }),
      ).toBeVisible();
    }
    await expect(
      staffPages[0]!.getByRole('option', { name: `${names[1]} · In use by a teammate` }),
    ).toBeDisabled();
    const pages = await Promise.all(customers.map((context) => context.newPage()));
    await Promise.all(pages.map((page) => page.goto(`/join/${serviceId}`)));
    await Promise.all(
      pages.map((page) =>
        page.getByRole('button', { name: 'Join this queue', exact: true }).click(),
      ),
    );
    await Promise.all(pages.map((page) => expect(page).toHaveURL(/\/ticket$/)));
    const tickets = (await Promise.all(
      customers.map(async (context, index) => ({
        ...(await (await context.request.get('/api/v1/tickets/current')).json()),
        index,
      })),
    )) as { id: string; number: string; joinedAt: string; index: number }[];
    const ordered = tickets.sort(
      (a, b) =>
        Date.parse(a.joinedAt) - Date.parse(b.joinedAt) ||
        Number(a.number.split('-').at(-1)) - Number(b.number.split('-').at(-1)),
    );
    expect(new Set(ordered.map((ticket) => ticket.number)).size).toBe(5);
    await customers[ordered[0]!.index]!.setOffline(true);
    await Promise.all(
      staffPages.map((page) =>
        page.getByRole('button', { name: 'Call next customer', exact: true }).click(),
      ),
    );
    await Promise.all(
      staffPages.map((page) =>
        expect(page.getByText('Called to counter', { exact: true })).toBeVisible(),
      ),
    );
    const called = (await (await staff[0]!.request.get('/api/v1/snapshot')).json()).tickets.filter(
      (ticket: { serviceId: string; status: string }) =>
        ticket.serviceId === serviceId && ticket.status === 'CALLED',
    ) as { id: string; counterId: string }[];
    expect(called.map((ticket) => ticket.id).sort()).toEqual(
      ordered
        .slice(0, 2)
        .map((ticket) => ticket.id)
        .sort(),
    );
    expect(new Set(called.map((ticket) => ticket.counterId)).size).toBe(2);
    await customers[ordered[0]!.index]!.setOffline(false);
    await expect(
      pages[ordered[0]!.index]!.getByRole('heading', { name: 'It’s your turn!' }),
    ).toBeVisible();
    await pages[ordered[1]!.index]!.reload();
    await expect(
      pages[ordered[1]!.index]!.getByRole('heading', { name: 'It’s your turn!' }),
    ).toBeVisible();
    await pages[ordered[2]!.index]!.getByRole('button', { name: 'Leave this queue' }).click();
    await pages[ordered[2]!.index]!.getByRole('button', {
      name: 'Leave queue',
      exact: true,
    }).click();
    await expect(
      pages[ordered[2]!.index]!.getByRole('heading', { name: 'You’ve left the queue.' }),
    ).toBeVisible();
    await staffPages[0]!.getByRole('button', { name: 'No show', exact: true }).click();
    await staffPages[0]!.getByRole('button', { name: 'Mark no-show', exact: true }).click();
    await staffPages[1]!.getByRole('button', { name: 'Start service', exact: true }).click();
    await staffPages[1]!.getByRole('button', { name: 'Complete service', exact: true }).click();
    await staffPages[0]!.getByRole('button', { name: 'Call next customer', exact: true }).click();
    await expect(
      pages[ordered[3]!.index]!.getByRole('heading', { name: 'It’s your turn!' }),
    ).toBeVisible();
  } finally {
    for (const customer of customers) {
      await customer.setOffline(false);
      const ticket = (await (await customer.request.get('/api/v1/tickets/current')).json()) as {
        id: string;
        status: string;
        counterId: string;
      } | null;
      if (ticket?.status === 'WAITING') await mutate(customer, '/tickets/cancel', {});
      else if (ticket && ['CALLED', 'SERVING'].includes(ticket.status))
        await mutate(
          staff[desks.indexOf(ticket.counterId)]!,
          `/staff/tokens/${ticket.id}/${ticket.status === 'CALLED' ? 'no-show' : 'complete'}`,
          {},
        );
    }
    for (let index = 0; index < 2; index++) {
      if (users[index]) {
        expect((await mutate(admin, `/staff/counters/${desks[index]}/close`, {})).ok()).toBe(true);
        expect(
          (await mutate(admin, `/admin/staff/${users[index]}`, { active: false }, 'PATCH')).ok(),
        ).toBe(true);
      }
    }
    await mutate(admin, `/admin/services/${serviceId}`, {}, 'DELETE');
    await Promise.all([admin, ...staff, ...customers].map((context) => context.close()));
  }
});

test('navigation, history pagination, settings, CSV and QR controls remain usable', async ({
  browser,
  baseURL,
}) => {
  test.setTimeout(90000);
  const context = await browser.newContext({
    baseURL,
    permissions: ['clipboard-read', 'clipboard-write'],
  });
  await login(context, 'admin@queueflow.local', env.SEED_ADMIN_PASSWORD!);
  const page = await context.newPage();
  // Headed Chrome opens a blocking OS print dialog. Verify the print request separately
  // and render the real authenticated print page to PDF in the same Chrome headlessly.
  if (process.env.E2E_HEADED === 'true')
    await page.addInitScript(() => {
      window.print = () => {
        (window as typeof window & { printRequested: boolean }).printRequested = true;
      };
    });
  const settings = (await (await context.request.get('/api/v1/settings')).json()) as {
    name: string;
    timezone: string;
  };
  try {
    await page.goto('/admin');
    const download = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Export current records' }).click();
    const exported = await download;
    expect(exported.suggestedFilename()).toBe('queueflow-current-records.csv');
    expect(readFileSync((await exported.path())!, 'utf8').startsWith('\ufeff"token"')).toBe(true);
    mkdirSync('.verification', { recursive: true });
    await exported.saveAs('.verification/chrome-current-records.csv');
    const savedCsv = readFileSync('.verification/chrome-current-records.csv');
    expect(savedCsv.equals(readFileSync((await exported.path())!))).toBe(true);
    mkdirSync('docs/testing', { recursive: true });
    writeFileSync(
      'docs/testing/chrome-csv.json',
      JSON.stringify(
        {
          verifiedAt: new Date().toISOString(),
          browserVersion: browser.version(),
          headed: process.env.E2E_HEADED === 'true',
          filename: exported.suggestedFilename(),
          bytes: savedCsv.length,
          sha256: createHash('sha256').update(savedCsv).digest('hex'),
          utf8BomAndHeader: true,
          savedFileMatchesBrowserDownload: true,
        },
        null,
        2,
      ) + '\n',
    );
    await page.getByRole('button', { name: 'Help & support' }).click();
    await expect(page.getByRole('dialog', { name: "We're here to help" })).toBeVisible();
    await page.getByRole('button', { name: 'Got it', exact: true }).click();
    await page.keyboard.press('Control+k');
    await page.getByRole('combobox', { name: 'Find a page' }).fill('History');
    await page.keyboard.press('Escape');
    await page.goto('/staff/history');
    const history = (await (
      await context.request.get('/api/v1/staff/history?page=1&limit=10')
    ).json()) as { pages: number; total: number };
    if (history.pages > 1) {
      await page.getByRole('button', { name: 'Next', exact: true }).click();
      await expect(
        page.getByText(`${history.total} tickets · Page 2 of ${history.pages}`, { exact: true }),
      ).toBeVisible();
    }
    await page.getByLabel('Search tokens').fill('no-matching-audit-token');
    await expect(page.getByText('Completed services will appear here.')).toBeVisible();
    await page.goto('/admin/settings');
    await page.getByLabel('Organisation name').fill(`${settings.name} review`);
    await page.getByLabel('Reporting timezone').selectOption('Asia/Dubai');
    await page.getByRole('button', { name: 'Save changes', exact: true }).click();
    await expect(page.getByText('Changes saved.', { exact: true })).toBeVisible();
    expect((await (await context.request.get('/api/v1/settings')).json()).timezone).toBe(
      'Asia/Dubai',
    );
    await page.goto('/admin/qr-codes');
    await page.getByRole('button', { name: 'Copy link', exact: true }).first().click();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toContain('/join/');
    await page.getByRole('button', { name: 'Print QR', exact: true }).first().click();
    mkdirSync('.verification', { recursive: true });
    if (process.env.E2E_HEADED === 'true') {
      expect(
        await page.evaluate(
          () => (window as typeof window & { printRequested: boolean }).printRequested,
        ),
      ).toBe(true);
      const printBrowser = await browser
        .browserType()
        .launch({ headless: true, executablePath: process.env.E2E_EXECUTABLE_PATH });
      try {
        const printContext = await printBrowser.newContext({
          baseURL,
          storageState: await context.storageState(),
        });
        const printPage = await printContext.newPage();
        await printPage.goto('/admin/qr-codes');
        await expect(
          printPage.getByRole('button', { name: 'Print QR', exact: true }).first(),
        ).toBeVisible();
        await printPage.emulateMedia({ media: 'print' });
        await printPage.pdf({ path: '.verification/qr-print-audit.pdf', printBackground: true });
      } finally {
        await printBrowser.close();
      }
    } else {
      await page.emulateMedia({ media: 'print' });
      await page.pdf({ path: '.verification/qr-print-audit.pdf', printBackground: true });
      await page.emulateMedia({ media: 'screen' });
    }
    await page.setViewportSize({ width: 320, height: 800 });
    await page.goto('/admin/predictions');
    await expect(
      page.getByRole('heading', { name: 'Model comparison', exact: true }),
    ).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    await page.getByRole('button', { name: 'Open navigation', exact: true }).click();
    await page.getByRole('button', { name: /Open profile menu/ }).click();
    await page.getByRole('menuitem', { name: 'Sign out', exact: true }).click();
    await expect(page).toHaveURL(/\/login$/);
  } finally {
    // Restore through a fresh authorised context even after the sign-out check.
    await login(context, 'admin@queueflow.local', env.SEED_ADMIN_PASSWORD!);
    expect((await mutate(context, '/admin/settings', settings, 'PUT')).ok()).toBe(true);
    await context.close();
  }
});
