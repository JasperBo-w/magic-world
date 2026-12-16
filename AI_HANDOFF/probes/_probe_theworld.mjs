import { chromium } from 'playwright-core';
import { createServer } from 'node:http';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { extname, join, normalize, resolve } from 'node:path';

const root = resolve('dist');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.json': 'application/json', '.ogg': 'audio/ogg', '.glb': 'model/gltf-binary' };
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
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const pageErrors = [];
page.on('console',m=>{if(m.type()==='error'&&!m.text().includes('Failed to load resource'))pageErrors.push(m.text().slice(0,500))});
page.on('pageerror', (e) => pageErrors.push(e.message));

await page.goto(`http://127.0.0.1:${server.address().port}/?sandbox&capture`, { waitUntil: 'load' });
await page.waitForFunction(() => window.lab?.ready && window.lab.spells && window.lab.step, null, { timeout: 60000 });
await page.evaluate(() => window.lab.begin?.());
await page.evaluate(() => {
  const canvas = document.querySelector('canvas');
  Object.defineProperty(document, 'pointerLockElement', { get: () => canvas, configurable: true });
});

const step = (n) => page.evaluate((k) => window.lab.step(1 / 60, k), n);
const state = () => page.evaluate(() => window.lab.spells.__theworld);
const down = (button) => page.evaluate((b) => document.querySelector('canvas').dispatchEvent(new MouseEvent('mousedown', { button: b, bubbles: true })), button);
const up = (button) => page.evaluate((b) => window.dispatchEvent(new MouseEvent('mouseup', { button: b, bubbles: true })), button);

await step(120);
await page.evaluate(() => window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyT', bubbles: true })));
const selected = await page.evaluate(() => ({
  index: window.lab.spells.selected,
  key: window.lab.spells.keys()[window.lab.spells.selected],
  count: window.lab.spells.keys().length,
  caps: [...document.querySelectorAll('#spells .spell > i')].map((el) => el.textContent),
}));

await down(0);
await step(1);
await up(0);
await step(9);
await page.screenshot({ path: '_verify_theworld_turn.png' });
await step(7);
const frozenEarly = await state();
await page.screenshot({ path: '_verify_theworld_manifest.png' });
await step(30);
await page.screenshot({ path: '_verify_theworld_guard.png' });
const frozen = await state();
const paceFrozen = await page.evaluate(() => window.lab.spells.worldPace);
const freezeVisual = await page.evaluate(() => ({ phase: window.lab.time.phase, on: window.lab.time.on, dark: window.lab.time.dark }));

await page.evaluate(() => { window.lab.third = true; });
await step(20);
const thirdPerson = await page.evaluate(() => window.lab.third);
await page.screenshot({ path: '_verify_theworld_third.png' });

await page.evaluate(() => { window.lab.third = false; });
await step(8);
await down(2);
await step(2);
await up(2);
await step(14);
const attacking = await state();
const shakeAttacking = await page.evaluate(() => window.lab.spells.shake);
await page.screenshot({ path: '_verify_theworld_attack.png' });
await step(18);
await page.screenshot({ path: '_verify_theworld_final.png' });
await step(18);
await page.screenshot({ path: '_verify_theworld_after.png' });
const afterAttack = await state();
const shakeAfterAttack = await page.evaluate(() => window.lab.spells.shake);

await down(0);
await step(1);
await up(0);
await step(6);
await page.screenshot({ path: '_verify_theworld_release.png' });
await step(12);
const released = await state();
const paceReleased = await page.evaluate(() => window.lab.spells.worldPace);
await page.screenshot({ path: '_verify_theworld_off.png' });

console.log(JSON.stringify({
  build: await page.evaluate(() => document.getElementById('ver')?.textContent),
  selected,
  frozenEarly,
  frozen,
  paceFrozen,
  freezeVisual,
  thirdPerson,
  attacking,
  shakeAttacking,
  afterAttack,
  shakeAfterAttack,
  released,
  paceReleased,
  labErrors: await page.evaluate(() => window.lab.errors || []),
  pageErrors,
}, null, 2));

await browser.close();
server.close();

