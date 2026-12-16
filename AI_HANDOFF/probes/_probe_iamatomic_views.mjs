import { chromium } from 'playwright-core';
import { createServer } from 'node:http';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { extname, join, normalize, resolve } from 'node:path';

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

const browser = await chromium.launch({
  executablePath: process.env.CHROME,
  headless: true,
  args: ['--mute-audio', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--enable-gpu'],
});

const pageErrors = [];
async function run(mode) {
  const first = mode === 'first';
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('pageerror', (e) => pageErrors.push(`${mode}: ${e.message}`));
  page.on('console', (m) => {
    if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) pageErrors.push(`${mode}: ${m.text()}`);
  });
  await page.goto(`http://127.0.0.1:${server.address().port}/?sandbox&capture${first ? '&first' : ''}`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.lab?.ready && window.lab.spells, null, { timeout: 60000 });
  await page.evaluate(() => window.lab.begin?.());
  await page.evaluate(() => window.lab.step(1 / 60, 90));
  const keys = await page.evaluate(() => window.lab.spells.keys());
  const atomicIndex = keys.indexOf('atomic');
  await page.evaluate((i) => window.lab.spells.select(i), atomicIndex);
  await page.evaluate(() => {
    const dom = window.lab.renderer.domElement;
    Object.defineProperty(document, 'pointerLockElement', { get: () => dom, configurable: true });
    dom.dispatchEvent(new MouseEvent('mousedown', { button: 0, bubbles: true }));
  });

  let at = 0;
  const stage = async (t, name) => {
    const frames = Math.max(1, Math.round((t - at) * 60));
    await page.evaluate((n) => window.lab.step(1 / 60, n), frames);
    at = t;
    const state = await page.evaluate(() => ({
      atomic: window.lab.spells.__atomic,
      cameraPosition: window.lab.camera.position.toArray().map((v) => +v.toFixed(2)),
      cameraFov: +window.lab.camera.fov.toFixed(2),
      hudOpacity: getComputedStyle(document.getElementById('spells')).opacity,
      errors: window.lab.errors.slice(-4),
    }));
    console.log(mode, name, JSON.stringify(state));
    await page.screenshot({ path: `_verify_atomic_v2_${mode}_${name}.png` });
  };

  await stage(0.8, '1_gather');
  await stage(2.1, '2_compress');
  await stage(3.2, '3_array');
  if (!first) {
    const switched = await page.evaluate(() => {
      window.lab.third = false;
      window.lab.step(1 / 60, 2);
      return window.lab.spells.__atomic;
    });
    console.log(mode, 'switch-first', JSON.stringify(switched));
    const restored = await page.evaluate(() => {
      window.lab.third = true;
      window.lab.step(1 / 60, 2);
      return window.lab.spells.__atomic;
    });
    console.log(mode, 'switch-third', JSON.stringify(restored));
  }
  await page.evaluate(() => window.dispatchEvent(new MouseEvent('mouseup', { button: 0, bubbles: true })));
  await stage(4.8, '4_line');
  await stage(6.82, '5_burst');
  await stage(7.7, '6_after');
  await stage(9.7, '7_fade');
  const finished = await page.evaluate(() => ({
    atomic: window.lab.spells.__atomic,
    hudOpacity: getComputedStyle(document.getElementById('spells')).opacity,
    bodyClass: document.body.className,
    errors: window.lab.errors.slice(-6),
  }));
  console.log(mode, 'finish', JSON.stringify(finished));
  await page.close();
};

await run('third');
await run('first');
console.log('page-errors', JSON.stringify([...new Set(pageErrors)]));
console.log('build', await browser.newPage().then(async (page) => {
  await page.goto(`http://127.0.0.1:${server.address().port}/`, { waitUntil: 'domcontentloaded' });
  const text = await page.textContent('#ver');
  await page.close();
  return text;
}));
await browser.close();
server.close();
