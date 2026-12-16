import { chromium } from 'playwright-core';
import { createServer } from 'node:http';
import { createReadStream, existsSync, mkdirSync, statSync } from 'node:fs';
import { extname, join, normalize, resolve } from 'node:path';
import { writeFile } from 'node:fs/promises';

const root = resolve('dist');
const outDir = resolve('AI_HANDOFF/evidence/MOBILITY');
mkdirSync(outDir, { recursive: true });

const types = {
  '.webp': 'image/webp',
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.json': 'application/json',
  '.ogg': 'audio/ogg',
  '.wasm': 'application/wasm',
  '.glb': 'model/gltf-binary',
};

const server = createServer((req, res) => {
  let file = normalize(join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname)));
  if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
  if (!file.startsWith(root) || !existsSync(file)) return void res.writeHead(404).end();
  res.writeHead(200, { 'Content-Type': types[extname(file)] ?? 'application/octet-stream', 'Cache-Control': 'no-store' });
  createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));

const browser = await chromium.launch({
  executablePath: process.env.CHROME || 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  headless: true,
  args: ['--mute-audio', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--enable-gpu'],
});

const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const pageErrors = [];
page.on('pageerror', (e) => pageErrors.push('PAGE ' + e.message));
page.on('console', (m) => {
  if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) pageErrors.push(m.text());
});

await page.goto(`http://127.0.0.1:${server.address().port}/?sandbox&capture&quality=high`, { waitUntil: 'load' });
await page.waitForFunction(() => window.lab?.ready && window.lab.walker && window.lab.step, null, { timeout: 60000 });
await page.evaluate(() => {
  window.lab.begin?.();
  window.lab.teleport(0, 20, 0, -20);
  window.lab.step(1 / 60, 15);
});

// 1. Infinite Jump: 6 consecutive Space taps separated by 0.25s (15 frames)
const jumpResult = await page.evaluate(() => {
  const startY = window.lab.walker.feet.y;
  let peakY = startY;
  const tapHeights = [];
  for (let tap = 0; tap < 6; tap++) {
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space', bubbles: true }));
    window.lab.step(1 / 60, 2);
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'Space', bubbles: true }));
    for (let f = 0; f < 13; f++) {
      window.lab.step(1 / 60, 1);
      if (window.lab.walker.feet.y > peakY) peakY = window.lab.walker.feet.y;
    }
    tapHeights.push(+window.lab.walker.feet.y.toFixed(2));
  }
  const airSteps = window.lab.walker.steps;
  // Let player fall back and land
  window.lab.step(1 / 60, 220);
  return {
    startY: +startY.toFixed(2),
    peakY: +peakY.toFixed(2),
    climb: +(peakY - startY).toFixed(2),
    airSteps,
    tapHeights,
    landedGrounded: window.lab.walker.grounded,
  };
});

// 2. Rapid-Tap Shift Dash: 5 rapid ShiftLeft taps every 0.12s (7 frames)
const dashResult = await page.evaluate(() => {
  window.lab.teleport(0, 30, 0, -30);
  window.lab.step(1 / 60, 10);
  const x0 = window.lab.walker.feet.x, z0 = window.lab.walker.feet.z;
  const tapDist = [];
  for (let tap = 0; tap < 5; tap++) {
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'ShiftLeft', bubbles: true }));
    window.lab.step(1 / 60, 2);
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'ShiftLeft', bubbles: true }));
    window.lab.step(1 / 60, 6);
    tapDist.push(+Math.hypot(window.lab.walker.feet.x - x0, window.lab.walker.feet.z - z0).toFixed(2));
  }
  window.lab.step(1 / 60, 40);
  const totalDist = +Math.hypot(window.lab.walker.feet.x - x0, window.lab.walker.feet.z - z0).toFixed(2);
  return { tapDist, totalDist, hangAfter: window.lab.walker.hang };
});

// 3. Mid-Air Infinite Jump + Rapid Shift Combo
const comboResult = await page.evaluate(() => {
  window.lab.teleport(0, 25, 0, -25);
  window.lab.step(1 / 60, 10);
  const y0 = window.lab.walker.feet.y, z0 = window.lab.walker.feet.z;
  for (let i = 0; i < 3; i++) {
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space', bubbles: true }));
    window.lab.step(1 / 60, 2);
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'Space', bubbles: true }));
    window.lab.step(1 / 60, 10);
  }
  for (let i = 0; i < 3; i++) {
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'ShiftLeft', bubbles: true }));
    window.lab.step(1 / 60, 2);
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'ShiftLeft', bubbles: true }));
    window.lab.step(1 / 60, 6);
  }
  // Jump right out of dash!
  window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space', bubbles: true }));
  window.lab.step(1 / 60, 2);
  window.dispatchEvent(new KeyboardEvent('keyup', { code: 'Space', bubbles: true }));
  window.lab.step(1 / 60, 10);
  const midY = +window.lab.walker.feet.y.toFixed(2);
  const midDist = +Math.abs(window.lab.walker.feet.z - z0).toFixed(2);
  window.lab.step(1 / 60, 200);
  return {
    climb: +(midY - y0).toFixed(2),
    midDist,
    landedGrounded: window.lab.walker.grounded,
    hangAfter: window.lab.walker.hang,
  };
});

const checks = {
  infiniteJumpClimbsHigh: jumpResult.airSteps >= 5 && jumpResult.climb >= 4.0 && jumpResult.landedGrounded,
  rapidShiftDashChains: dashResult.totalDist >= 16.0 && dashResult.tapDist[4] > dashResult.tapDist[1] + 5.0 && !dashResult.hangAfter,
  airJumpAndDashComboWorks: comboResult.climb >= 2.0 && comboResult.midDist >= 10.0 && comboResult.landedGrounded && !comboResult.hangAfter,
  zeroErrors: pageErrors.length === 0,
};

const result = {
  checks,
  passed: Object.values(checks).filter(Boolean).length,
  total: Object.keys(checks).length,
  jumpResult,
  dashResult,
  comboResult,
  pageErrors,
};

await writeFile(join(outDir, '_mobility_report.json'), JSON.stringify(result, null, 2));
console.log(JSON.stringify(result, null, 2));

await browser.close();
server.close();
process.exit(result.passed === result.total ? 0 : 1);
