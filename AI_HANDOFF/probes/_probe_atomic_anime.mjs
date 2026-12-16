import { chromium } from 'playwright-core';
import { createServer } from 'node:http';
import { createReadStream, existsSync, mkdirSync, statSync } from 'node:fs';
import { extname, join, normalize, resolve } from 'node:path';
import { writeFile } from 'node:fs/promises';

const root = resolve('dist');
const outDir = resolve('AI_HANDOFF/evidence/ATOMIC_ANIME');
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
await page.waitForFunction(() => window.lab?.ready && window.lab.spells && window.lab.step, null, { timeout: 60000 });
await page.evaluate(() => {
  window.lab.begin?.();
  const dom = window.lab.renderer.domElement;
  Object.defineProperty(document, 'pointerLockElement', { get: () => dom, configurable: true });
  window.lab.step(1 / 60, 20);
});

// Select BracketRight (] 原子) near the village & switch to starry night for extra anime vibe!
await page.evaluate(() => {
  window.dispatchEvent(new KeyboardEvent('keydown', { code: 'BracketRight', bubbles: true }));
  window.lab.teleport(-6, 8, -22, 19.9);
  window.lab.step(1 / 60, 10);
});
const beforeFallen = await page.evaluate(() => window.lab.ruin?.fallen ?? 0);

// Start holding Left Click past 0.85s cancel threshold -> locks into full I AM ATOMIC anime sequence!
const arrayState = await page.evaluate(() => {
  const dom = window.lab.renderer.domElement;
  dom.dispatchEvent(new MouseEvent('mousedown', { button: 0, bubbles: true }));
  window.lab.step(1 / 60, 65); // ~1.08s
  window.dispatchEvent(new MouseEvent('mouseup', { button: 0, bubbles: true }));
  window.lab.step(1 / 60, 95); // ~2.66s (spherical magic cage + glowing slime katana!)
  return {
    key: window.lab.spells.keys()[window.lab.spells.selected],
    atomic: window.lab.spells.__atomic,
  };
});
await page.screenshot({ path: join(outDir, '_verify_atomic_sword_array.png') });

// Advance to "I..." -> "I AM..." -> "ATOMIC." vacuum freeze (~4.96s)
const whisperState = await page.evaluate(() => {
  window.lab.step(1 / 60, 138); // ~4.96s
  return {
    atomic: window.lab.spells.__atomic,
    subEn: document.querySelector('#atomic .en')?.textContent,
    subCn: document.querySelector('#atomic .cn')?.textContent,
    cinema: document.body.classList.contains('atomic-cinema'),
  };
});
await page.screenshot({ path: join(outDir, '_verify_atomic_whisper_freeze.png') });

// Advance to Colossal 78m Sapphire-Violet Nuclear Light Dome & 140m Beam (~6.15s)
const domeState = await page.evaluate(() => {
  window.lab.step(1 / 60, 72); // ~6.16s
  return {
    atomic: window.lab.spells.__atomic,
    subEn: document.querySelector('#atomic .en')?.textContent,
    fallen: window.lab.ruin?.fallen ?? 0,
  };
});
await page.screenshot({ path: join(outDir, '_verify_atomic_dome_burst.png') });

// Advance to Aftermath (~9.15s)
const afterState = await page.evaluate(() => {
  window.lab.step(1 / 60, 180); // ~9.16s
  return {
    atomic: window.lab.spells.__atomic,
    fallen: window.lab.ruin?.fallen ?? 0,
  };
});
await page.screenshot({ path: join(outDir, '_verify_atomic_aftermath.png') });

// Advance to clean completion (>11.4s)
const endState = await page.evaluate(() => {
  window.lab.step(1 / 60, 160);
  return {
    atomic: window.lab.spells.__atomic,
    cinema: document.body.classList.contains('atomic-cinema'),
    fallen: window.lab.ruin?.fallen ?? 0,
  };
});

const checks = {
  selectsAtomic: arrayState.key === 'atomic',
  slimeSwordAndArrayActive: arrayState.atomic.phase === 'array' && arrayState.atomic.swordVisible === true,
  trilogyWhisperFreezeWorks: whisperState.atomic.phase === 'line' && whisperState.atomic.lineBeat === 3 && whisperState.cinema === true && /A\s*T\s*O\s*M\s*I\s*C/i.test(whisperState.subEn || ''),
  animeDomeDetonatesAndDestroys: domeState.atomic.phase === 'burst' && domeState.atomic.domeVisible === true && domeState.atomic.domeRadius >= 40 && afterState.fallen - beforeFallen > 0,
  completesAndCleansUp: endState.atomic.active === false && endState.atomic.phase === 'idle' && endState.cinema === false,
  zeroErrors: pageErrors.length === 0,
};

const result = {
  checks,
  passed: Object.values(checks).filter(Boolean).length,
  total: Object.keys(checks).length,
  arrayState,
  whisperState,
  domeState,
  afterState,
  fallenDelta: endState.fallen - beforeFallen,
  endState,
  pageErrors,
};

await writeFile(join(outDir, '_atomic_anime_report.json'), JSON.stringify(result, null, 2));
console.log(JSON.stringify(result, null, 2));

await browser.close();
server.close();
process.exit(result.passed === result.total ? 0 : 1);
