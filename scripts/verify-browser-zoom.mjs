import { chromium } from '@playwright/test';
import { writeFileSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
const extension = resolve('.verification/zoom-extension');
mkdirSync(extension, { recursive: true });
writeFileSync(
  extension + '/manifest.json',
  JSON.stringify({
    manifest_version: 3,
    name: 'QueueFlow local zoom verification',
    version: '1.0',
    permissions: ['tabs'],
    background: { service_worker: 'background.js' },
  }),
);
writeFileSync(
  extension + '/background.js',
  `chrome.tabs.onUpdated.addListener((id,change,tab)=>{if(change.status==='complete'&&tab.url?.startsWith('http://127.0.0.1:8082/'))chrome.tabs.setZoom(id,2);});`,
);
const context = await chromium.launchPersistentContext(
  resolve('.verification/chrome-zoom-extension-profile'),
  {
    headless: false,
    executablePath: process.env.E2E_EXECUTABLE_PATH,
    viewport: null,
    args: [
      '--window-size=1440,1000',
      `--disable-extensions-except=${extension}`,
      `--load-extension=${extension}`,
    ],
  },
);
try {
  const page = context.pages()[0];
  await page.goto('http://127.0.0.1:8082/services');
  await page.locator('h1').waitFor();
  await page.waitForTimeout(3000);
  mkdirSync('docs/design/release', { recursive: true });
  const worker = context.serviceWorkers()[0];
  if (!worker) throw Error('Local zoom verifier extension missing');
  const tab = await worker.evaluate(async () => {
    const tabs = await globalThis.chrome.tabs.query({});
    const tab = tabs.find((t) => t.url?.includes(':8082/'));
    return { zoom: await globalThis.chrome.tabs.getZoom(tab.id) };
  });
  if (tab.zoom !== 2) throw Error('Browser zoom is not 200%');
  const session = await context.newCDPSession(page);
  async function capture(path) {
    await page.waitForTimeout(400);
    const screenshot = await session.send('Page.captureScreenshot', {
      format: 'png',
      fromSurface: true,
      captureBeyondViewport: false,
    });
    writeFileSync(path, Buffer.from(screenshot.data, 'base64'));
  }
  await capture('docs/design/release/services-browser-zoom-200.png');
  await page
    .locator('#service-list')
    .evaluate((element) => element.scrollIntoView({ block: 'start', behavior: 'instant' }));
  await capture('docs/design/release/services-browser-zoom-200-services.png');
  const result = {
    ...tab,
    ...(await page.evaluate(() => ({
      innerWidth,
      innerHeight,
      outerWidth,
      devicePixelRatio,
      overflow: document.documentElement.scrollWidth > innerWidth,
    }))),
  };
  writeFileSync(
    'docs/design/release/zoom-measurement.json',
    JSON.stringify(result, null, 2) + '\n',
  );
  console.log(JSON.stringify(result));
} finally {
  await context.close();
}
