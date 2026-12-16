import { chromium } from 'playwright-core';
import { createServer } from 'node:http';
import { createReadStream, existsSync, mkdirSync, statSync } from 'node:fs';
import { extname, join, normalize, resolve } from 'node:path';
import { writeFile } from 'node:fs/promises';

const root = resolve('dist');
const outDir = resolve('AI_HANDOFF/evidence/SUSANOO');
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

// 1. Check 24-medallion HUD layout & KeyU selection
const hudCheck = await page.evaluate(() => {
  window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyU', bubbles: true }));
  window.lab.step(1 / 60, 4);
  const items = [...document.querySelectorAll('#spells .spell')];
  const lastRect = items.at(-1)?.getBoundingClientRect();
  return {
    count: window.lab.spells.keys().length,
    selectedKey: window.lab.spells.keys()[window.lab.spells.selected],
    spellName: document.querySelector('#spells .name')?.textContent,
    cap24: items[23]?.querySelector('i')?.textContent,
    lastRight: lastRect ? +lastRect.right.toFixed(1) : null,
    viewportWidth: window.innerWidth,
    fitsViewport: lastRect ? lastRect.right <= 1135 : false,
  };
});

// 2. Awaken Complete-Body Susanoo under Starry Night sky!
await page.evaluate(() => {
  window.lab.setNight(true, true);
  window.lab.teleport(-2, 6, -22, 19.9);
  window.lab.follow.pitch = 0.08;
  window.lab.step(1 / 60, 12);
  const dom = window.lab.renderer.domElement;
  dom.dispatchEvent(new MouseEvent('mousedown', { button: 0, bubbles: true }));
  window.lab.step(1 / 60, 8);
  window.dispatchEvent(new MouseEvent('mouseup', { button: 0, bubbles: true }));
  window.lab.step(1 / 60, 56);
});
const awakenState = await page.evaluate(() => window.lab.spells.__susanoo);

// Heroic front-3/4 showcase of the 13.5m Complete-Body Susanoo under the Milky Way (clear open meadow side)
await page.evaluate(() => {
  const f = window.lab.walker.feet;
  const yw = window.lab.walker.yaw;
  const fx = Math.sin(yw), fz = Math.cos(yw);
  const eye = [f.x + fx * 15.5 - fz * 6.5, f.y + 8.8, f.z + fz * 15.5 + fx * 6.5];
  const tgt = [f.x, f.y + 6.6, f.z];
  window.lab.view(eye, tgt);
  window.lab.step(1 / 60, 4);
});
await page.screenshot({ path: join(outDir, '_verify_susanoo_awaken.png') });
await page.evaluate(() => { window.lab.view(null); window.lab.step(1 / 60, 6); });

// 3. Test Greatsword 3-hit Combo Slash Wave (Left Click) into the village watchtower
const beforeSlash = await page.evaluate(() => window.lab.ruin?.fallen ?? 0);
await page.evaluate(() => {
  const dom = window.lab.renderer.domElement;
  dom.dispatchEvent(new MouseEvent('mousedown', { button: 0, bubbles: true }));
  window.lab.step(1 / 60, 14);
  window.dispatchEvent(new MouseEvent('mouseup', { button: 0, bubbles: true }));
});
await page.screenshot({ path: join(outDir, '_verify_susanoo_slash.png') });
const afterSlash = await page.evaluate(() => {
  const dom = window.lab.renderer.domElement;
  window.lab.step(1 / 60, 22);
  dom.dispatchEvent(new MouseEvent('mousedown', { button: 0, bubbles: true }));
  window.lab.step(1 / 60, 8);
  window.dispatchEvent(new MouseEvent('mouseup', { button: 0, bubbles: true }));
  window.lab.step(1 / 60, 48);
  return { state: window.lab.spells.__susanoo, fallen: window.lab.ruin?.fallen ?? 0 };
});

// 4. Reset ruin and test Right-Click Ultimate: Indra's Arrow!
await page.evaluate(() => {
  window.lab.ruin?.reset?.();
  window.lab.teleport(4, 2, -22, 19.9);
  window.lab.follow.pitch = 0.12;
  window.lab.step(1 / 60, 20);
});
const beforeIndra = await page.evaluate(() => window.lab.ruin?.fallen ?? 0);
const indraChargeState = await page.evaluate(() => {
  const dom = window.lab.renderer.domElement;
  dom.dispatchEvent(new MouseEvent('mousedown', { button: 2, bubbles: true }));
  window.lab.step(1 / 60, 64);
  return window.lab.spells.__susanoo;
});
await page.screenshot({ path: join(outDir, '_verify_susanoo_indra_charge.png') });

const indraBoomMid = await page.evaluate(() => {
  window.dispatchEvent(new MouseEvent('mouseup', { button: 2, bubbles: true }));
  window.lab.step(1 / 60, 28);
  return { state: window.lab.spells.__susanoo, fallen: window.lab.ruin?.fallen ?? 0 };
});
await page.screenshot({ path: join(outDir, '_verify_susanoo_indra_boom.png') });

const indraEnd = await page.evaluate(() => {
  window.lab.step(1 / 60, 90);
  const afterFallen = window.lab.ruin?.fallen ?? 0;
  // Switch away to Digit1 and verify Susanoo dismisses cleanly
  window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Digit1', bubbles: true }));
  window.lab.step(1 / 60, 12);
  return { afterFallen, dismissState: window.lab.spells.__susanoo };
});

const checks = {
  hud24MedallionsFit: hudCheck.count === 24 && hudCheck.selectedKey === 'susanoo' && hudCheck.cap24 === 'U' && hudCheck.fitsViewport,
  awakenWorks: awakenState.awakened && awakenState.phase === 'active' && awakenState.alpha >= 0.95 && awakenState.camK >= 0.85,
  greatswordSlashDestroys: afterSlash.state.slashCount >= 2 && afterSlash.fallen - beforeSlash > 0,
  indraChargesAndFires: indraChargeState.phase === 'indraCharge' && indraChargeState.indraCharge >= 0.9 && indraBoomMid.state.indraFiredCount >= 1,
  indraDetonatesAndDestroys: indraEnd.afterFallen - beforeIndra > 0,
  dismissesCleanlyOnSwitch: indraEnd.dismissState.phase === 'idle' && !indraEnd.dismissState.awakened,
  zeroErrors: pageErrors.length === 0,
};

const result = {
  checks,
  passed: Object.values(checks).filter(Boolean).length,
  total: Object.keys(checks).length,
  hudCheck,
  awakenState,
  slashFallenDelta: afterSlash.fallen - beforeSlash,
  afterSlashState: afterSlash.state,
  indraChargeState,
  indraBoomMid,
  indraFallenDelta: indraEnd.afterFallen - beforeIndra,
  dismissState: indraEnd.dismissState,
  pageErrors,
};

await writeFile(join(outDir, '_susanoo_report.json'), JSON.stringify(result, null, 2));
console.log(JSON.stringify(result, null, 2));

await browser.close();
server.close();
process.exit(result.passed === result.total ? 0 : 1);
