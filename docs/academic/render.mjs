import { createServer } from 'node:http';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { resolve, sep } from 'node:path';
import { chromium } from '@playwright/test';
const tool = resolve('.verification/diagram-tooling/node_modules/mermaid/dist');
const source = readFileSync('docs/academic/diagrams.md', 'utf8').replace(/\r\n/g, '\n');
const diagrams = [...source.matchAll(/## ([^\n]+)\n[\s\S]*?```mermaid\n([\s\S]*?)```/g)].map(
  (m) => ({ title: m[1], code: m[2], name: m[1].toLowerCase().replace(/[^a-z0-9]+/g, '-') }),
);
if (diagrams.length !== 9) throw Error('Expected nine academic diagram definitions');
const server = createServer((req, res) => {
  try {
    if (req.url === '/') {
      res.setHeader('Content-Type', 'text/html');
      res.end(
        `<html><body style="margin:16px;background:#f5f7fc"><script type="module">import mermaid from '/tool/mermaid.esm.min.mjs';mermaid.initialize({startOnLoad:false,securityLevel:'strict',theme:'base',deterministicIds:true,deterministicIDSeed:'queueflow-academic-2026',themeVariables:{fontFamily:'Arial',primaryColor:'#e8e3fa',primaryTextColor:'#20243b',primaryBorderColor:'#6446c8',lineColor:'#535e77',secondaryColor:'#d9f99d',tertiaryColor:'#ffdcc8'}});window.mermaid=mermaid;</script></body></html>`,
      );
      return;
    }
    const relative = decodeURIComponent(new URL(req.url, 'http://localhost').pathname).replace(
      /^\/tool\//,
      '',
    );
    const path = resolve(tool, relative);
    if (!path.startsWith(tool + sep)) throw Error('Invalid path');
    res.setHeader('Content-Type', path.endsWith('.css') ? 'text/css' : 'text/javascript');
    res.end(readFileSync(path));
  } catch {
    res.statusCode = 404;
    res.end('Not found');
  }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const browser = await chromium.launch({ executablePath: process.env.E2E_EXECUTABLE_PATH });
const evidence = [];
try {
  const page = await browser.newPage({ viewport: { width: 1800, height: 1400 } });
  await page.goto(`http://127.0.0.1:${server.address().port}`);
  await page.waitForFunction(() => !!window.mermaid);
  mkdirSync('docs/academic/figures', { recursive: true });
  for (const [index, d] of diagrams.entries()) {
    const svg = await page.evaluate(
      async ({ code, id }) => {
        await window.mermaid.parse(code);
        return (await window.mermaid.render(id, code)).svg;
      },
      { code: d.code, id: 'queueflow-' + index },
    );
    writeFileSync(`docs/academic/figures/${d.name}.svg`, svg + '\n');
    await page.evaluate((svg) => (document.body.innerHTML = svg), svg);
    await page.locator('svg').screenshot({ path: `docs/academic/figures/${d.name}.png` });
    evidence.push({ title: d.title, file: d.name, parsed: true, rendered: true });
  }
  writeFileSync(
    'docs/academic/figures/manifest.json',
    JSON.stringify(
      { renderer: 'Mermaid 12.4.1', applicationDependency: false, diagrams: evidence },
      null,
      2,
    ) + '\n',
  );
  console.log('All nine academic diagrams parsed and exported to SVG/PNG.');
} finally {
  await browser.close();
  await new Promise((r) => server.close(r));
}
