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
const allErrors = [];
const poses = ['idle', 'open', 'fist', 'point', 'blue', 'red'];

async function firstPerson() {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('pageerror', (e) => allErrors.push(`first: ${e.message}`));
  page.on('console', (m) => {
    if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) allErrors.push(`first: ${m.text()}`);
  });
  await page.goto(`http://127.0.0.1:${server.address().port}/?sandbox&capture&first`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.lab?.ready && window.lab.staff, null, { timeout: 60000 });
  await page.evaluate(() => {
    window.lab.begin?.();
    window.lab.step(1 / 60, 80);
  });
  const results = [];
  for (const pose of poses) {
    await page.evaluate((name) => window.lab.staff.testHandPose(name), pose);
    await page.evaluate(() => window.lab.step(1 / 60, 70));
    const result = await page.evaluate((name) => {
      const palm = window.lab.staff.hands.palm('right', new window.lab.THREE.Vector3());
      const tip = window.lab.staff.hands.indexTip('right', new window.lab.THREE.Vector3());
      return {
        name,
        debug: window.lab.staff.hands.debug,
        palm: palm.toArray().map((v) => +v.toFixed(4)),
        indexTip: tip.toArray().map((v) => +v.toFixed(4)),
        anchorGap: +palm.distanceTo(tip).toFixed(4),
        errors: window.lab.errors.slice(-4),
      };
    }, pose);
    results.push(result);
    await page.screenshot({ path: `_verify_hand_first_${pose}.png` });
  }
  await page.close();
  return results;
}

async function thirdPerson() {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('pageerror', (e) => allErrors.push(`third: ${e.message}`));
  page.on('console', (m) => {
    if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) allErrors.push(`third: ${m.text()}`);
  });
  await page.goto(`http://127.0.0.1:${server.address().port}/?sandbox&capture`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.lab?.ready && window.lab.me, null, { timeout: 60000 });
  await page.evaluate(() => {
    window.lab.third = true;
    window.lab.begin?.();
    window.lab.step(1 / 60, 80);
  });
  const results = [];
  for (const pose of poses) {
    await page.evaluate((name) => window.lab.me.setHandPose(name), pose);
    await page.evaluate(() => window.lab.step(1 / 60, 70));
    const result = await page.evaluate((name) => {
      const target = window.lab.me.handAnchor('right', name === 'red' || name === 'point' ? 'indexTip' : 'palm', new window.lab.THREE.Vector3());
      const eye = target.clone().add(new window.lab.THREE.Vector3(1.25, 0.34, 1.25));
      window.lab.view(eye.toArray(), target.toArray());
      window.lab.step(1 / 60, 2);
      return {
        name,
        debug: window.lab.me.debug,
        target: target.toArray().map((v) => +v.toFixed(4)),
        palm: window.lab.me.handAnchor('right', 'palm', new window.lab.THREE.Vector3()).toArray().map((v) => +v.toFixed(4)),
        errors: window.lab.errors.slice(-4),
      };
    }, pose);
    results.push(result);
    await page.screenshot({ path: `_verify_hand_third_${pose}.png` });
  }
  await page.close();
  return results;
}

const first = await firstPerson();
const third = await thirdPerson();
console.log('first', JSON.stringify(first, null, 2));
console.log('third', JSON.stringify(third, null, 2));
console.log('errors', JSON.stringify([...new Set(allErrors)]));
console.log('build', await browser.newPage().then(async (page) => {
  await page.goto(`http://127.0.0.1:${server.address().port}/`, { waitUntil: 'domcontentloaded' });
  const text = await page.textContent('#ver');
  await page.close();
  return text;
}));
await browser.close();
server.close();
