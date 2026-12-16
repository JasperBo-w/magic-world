import { chromium } from 'playwright-core';
import { createServer } from 'node:http';
import { createReadStream, existsSync, mkdirSync, statSync } from 'node:fs';
import { extname, join, normalize, resolve } from 'node:path';
import { writeFile } from 'node:fs/promises';

const root = resolve('dist');
const outDir = resolve('AI_HANDOFF/evidence/SIGIL_UPGRADE');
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

// Select BracketLeft ([ 符阵) and aim at the village watchtower
await page.evaluate(() => {
  window.dispatchEvent(new KeyboardEvent('keydown', { code: 'BracketLeft', bubbles: true }));
  window.lab.teleport(2, 4, -22, 19.9);
  window.lab.follow.pitch = 0.04;
  window.lab.step(1 / 60, 10);
});
const beforeFallen = await page.evaluate(() => window.lab.ruin?.fallen ?? 0);

// 1. Start holding Left Click — capture stylish early calligraphy drawing (~0.60s)!
const drawEarly = await page.evaluate(() => {
  const dom = window.lab.renderer.domElement;
  dom.dispatchEvent(new MouseEvent('mousedown', { button: 0, bubbles: true }));
  window.lab.step(1 / 60, 36);
  return {
    key: window.lab.spells.keys()[window.lab.spells.selected],
    sigil: window.lab.spells.__sigil,
  };
});
await page.screenshot({ path: join(outDir, '_verify_sigil_draw_early.png') });

// 2. Continue holding — capture full 9-layer colossal sky sigils + 24 giant floating talismans (~1.85s)!
const drawFull = await page.evaluate(() => {
  window.lab.step(1 / 60, 76);
  return window.lab.spells.__sigil;
});
await page.screenshot({ path: join(outDir, '_verify_sigil_draw_full.png') });

// 3. Peak charge convergence (~2.85s) & auto-release!
const chargePeak = await page.evaluate(() => {
  window.lab.step(1 / 60, 62);
  window.dispatchEvent(new MouseEvent('mouseup', { button: 0, bubbles: true }));
  return window.lab.spells.__sigil;
});
await page.screenshot({ path: join(outDir, '_verify_sigil_charge.png') });

// 4. Judgment Beam Impact (~3.85s)!
const impactState = await page.evaluate(() => {
  window.lab.step(1 / 60, 60);
  return {
    sigil: window.lab.spells.__sigil,
    fallen: window.lab.ruin?.fallen ?? 0,
  };
});
await page.screenshot({ path: join(outDir, '_verify_sigil_impact.png') });

// 5. Finish completely and verify clean reset to idle
const endState = await page.evaluate(() => {
  window.lab.step(1 / 60, 240);
  return {
    sigil: window.lab.spells.__sigil,
    fallen: window.lab.ruin?.fallen ?? 0,
  };
});

const checks = {
  selectsSigil: drawEarly.key === 'sigil',
  has9ColossalLayersAnd24Talismans: drawFull.layout.layers.length === 9 && drawFull.layout.layers[0].size >= 90 && drawFull.talismanCount === 24,
  drawEarlyStylishActive: drawEarly.sigil.active && drawEarly.sigil.drawCount >= 3 && drawEarly.sigil.viewK > 0.5,
  all9LayersDrawn: drawFull.drawCount === 9,
  judgmentStrikesAndDestroys: impactState.sigil.struck === true && endState.fallen - beforeFallen > 0,
  completesCleanly: endState.sigil.active === false && endState.sigil.phase === 'idle',
  zeroErrors: pageErrors.length === 0,
};

const result = {
  checks,
  passed: Object.values(checks).filter(Boolean).length,
  total: Object.keys(checks).length,
  drawEarly,
  drawFull: { ...drawFull, layout: { coreY: drawFull.layout.coreY, layerCount: drawFull.layout.layers.length, maxSize: drawFull.layout.layers[0].size } },
  chargePeak: { phase: chargePeak.phase, t: chargePeak.t, armed: chargePeak.armed, drawCount: chargePeak.drawCount, charge: chargePeak.charge },
  impactState: { phase: impactState.sigil.phase, t: impactState.sigil.t, struck: impactState.sigil.struck, fallen: impactState.fallen },
  fallenDelta: endState.fallen - beforeFallen,
  endState: { active: endState.sigil.active, phase: endState.sigil.phase, completed: endState.sigil.completed },
  pageErrors,
};

await writeFile(join(outDir, '_sigil_upgrade_report.json'), JSON.stringify(result, null, 2));
console.log(JSON.stringify(result, null, 2));

await browser.close();
server.close();
process.exit(result.passed === result.total ? 0 : 1);
