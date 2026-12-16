import { chromium } from 'playwright-core';
import { createServer } from 'node:http';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { extname, join, normalize, resolve } from 'node:path';
import { writeFile } from 'node:fs/promises';

const root = resolve('dist');
const types = { '.webp': 'image/webp', '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.ogg': 'audio/ogg', '.wasm': 'application/wasm', '.glb': 'model/gltf-binary' };
const server = createServer((req, res) => {
  let file = normalize(join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname)));
  if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
  if (!file.startsWith(root) || !existsSync(file)) return void res.writeHead(404).end();
  res.writeHead(200, { 'Content-Type': types[extname(file)] ?? 'application/octet-stream', 'Cache-Control': 'no-store' });
  createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const browser = await chromium.launch({ executablePath: process.env.CHROME, headless: true, args: ['--mute-audio', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--enable-gpu'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', (e) => errors.push('PAGE ' + e.message));
page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(m.text()); });
await page.goto(`http://127.0.0.1:${server.address().port}/?sandbox&capture`, { waitUntil: 'load' });
await page.waitForFunction(() => window.lab?.ready, null, { timeout: 60000 });
await page.evaluate(() => window.lab.begin?.());
await page.evaluate(() => {
  const dom = window.lab.renderer.domElement;
  Object.defineProperty(document, 'pointerLockElement', { get: () => dom, configurable: true });
});
await page.evaluate(() => window.lab.step(1 / 60, 50));
const keys = await page.evaluate(() => window.lab.spells.keys());
const results = [];
for (let i = 0; i < keys.length; i++) {
  if (keys[i] === 'atomic') continue;
  await page.evaluate((n) => window.lab.spells.select(n), i);
  await page.evaluate(() => window.lab.renderer.domElement.dispatchEvent(new MouseEvent('mousedown', { button: 0, bubbles: true })));
  await page.evaluate(() => window.lab.step(1 / 60, 24));
  await page.evaluate(() => window.dispatchEvent(new MouseEvent('mouseup', { button: 0, bubbles: true })));
  await page.evaluate(() => window.lab.step(1 / 60, 22));
  results.push(await page.evaluate((n) => ({ index: n, key: window.lab.spells.keys()[n], selected: window.lab.spells.selected, errors: window.lab.errors.slice(-2) }), i));
}
const report = {
  count: keys.length,
  keys,
  atomicIndex: keys.indexOf('atomic'),
  results,
  finalErrors: await page.evaluate(() => window.lab.errors),
  pageErrors: [...new Set(errors)],
  build: await page.evaluate(() => document.getElementById('ver')?.textContent),
};
console.log(JSON.stringify(report, null, 2));
await writeFile('_c3c_spell_regression.json', `${JSON.stringify(report, null, 2)}\n`, 'utf8');
await browser.close();
server.close();
