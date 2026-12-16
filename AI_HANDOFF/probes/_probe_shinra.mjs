import { chromium } from 'playwright-core';
import { createServer } from 'node:http';
import { createReadStream, existsSync, mkdirSync, statSync } from 'node:fs';
import { extname, join, normalize, resolve } from 'node:path';
import { writeFile } from 'node:fs/promises';

const root = resolve('dist');
const outDir = resolve('AI_HANDOFF/evidence/SHINRA');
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
});
await page.evaluate(() => window.lab.step(1 / 60, 40));

// 1. Check KeyX selection and 21-medallion HUD fit
const hudCheck = await page.evaluate(() => {
  window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyX', bubbles: true }));
  window.lab.step(1 / 60, 6);
  const keys = window.lab.spells.keys();
  const items = [...document.querySelectorAll('#spells .spell')];
  const lastRect = items.at(-1)?.getBoundingClientRect();
  return {
    count: keys.length,
    selectedIndex: window.lab.spells.selected,
    selectedKey: keys[window.lab.spells.selected],
    spellName: document.querySelector('#spells .name')?.textContent,
    lastKeyCap: items.at(-1)?.querySelector('i')?.textContent,
    lastRight: lastRect ? +lastRect.right.toFixed(1) : null,
    viewportWidth: window.innerWidth,
    fitsViewport: lastRect ? lastRect.right <= window.innerWidth - 4 : false,
  };
});

// 2. Test 1st-person hands anatomy & short-tap instant pulse mode
await page.evaluate(() => {
  window.lab.third = false;
  window.lab.teleport(-6, 14, -22, 19.9);
  window.lab.step(1 / 60, 14);
});
await page.screenshot({ path: join(outDir, '_verify_shinra_hands.png') });

const pulseCheck = await page.evaluate(() => {
  const before = window.lab.ruin?.fallen ?? 0;
  window.lab.renderer.domElement.dispatchEvent(new MouseEvent('mousedown', { button: 0, bubbles: true }));
  window.lab.step(1 / 60, 14);
  window.dispatchEvent(new MouseEvent('mouseup', { button: 0, bubbles: true }));
  window.lab.step(1 / 60, 14);
  const mid = window.lab.spells.__shinra;
  window.lab.step(1 / 60, 68);
  const end = window.lab.spells.__shinra;
  const after = window.lab.ruin?.fallen ?? 0;
  return { mid, end, fallenDelta: after - before };
});

// 3. Reset meadow and test FULL Super Shinra Tensei right in the hamlet plaza!
await page.evaluate(() => {
  window.lab.reset();
  window.lab.step(1 / 60, 20);
  window.lab.spells.select(window.lab.spells.keys().indexOf('shinra'));
  window.lab.third = true;
  window.lab.teleport(-8, 16, -22, 19.9);
  window.lab.step(1 / 60, 14);
});

const beforeSuper = await page.evaluate(() => ({ fallen: window.lab.ruin?.fallen ?? 0 }));

// Hold LMB for 1.68s (101 frames) to ascend high above the village!
const ascendSmooth = await page.evaluate(() => {
  window.lab.renderer.domElement.dispatchEvent(new MouseEvent('mousedown', { button: 0, bubbles: true }));
  let maxPosStep = 0;
  let maxRotDeg = 0;
  const prevPos = window.lab.camera.position.clone();
  const prevQuat = window.lab.camera.quaternion.clone();
  for (let i = 0; i < 101; i++) {
    window.lab.step(1 / 60, 1);
    const dp = window.lab.camera.position.distanceTo(prevPos);
    const dq = 2 * Math.acos(Math.min(1, Math.abs(window.lab.camera.quaternion.dot(prevQuat)))) * (180 / Math.PI);
    if (dp > maxPosStep) maxPosStep = dp;
    if (dq > maxRotDeg) maxRotDeg = dq;
    prevPos.copy(window.lab.camera.position);
    prevQuat.copy(window.lab.camera.quaternion);
  }
  return { maxPosStep: +maxPosStep.toFixed(3), maxRotDeg: +maxRotDeg.toFixed(2) };
});
const ascendState = await page.evaluate(() => ({
  shinra: window.lab.spells.__shinra,
  aloft: window.lab.walker?.aloft ?? null,
}));
await page.screenshot({ path: join(outDir, '_verify_shinra_ascend.png') });

// Release LMB -> compress -> push!
const pushSmooth = await page.evaluate(() => {
  window.dispatchEvent(new MouseEvent('mouseup', { button: 0, bubbles: true }));
  let maxPosStep = 0;
  let maxRotDeg = 0;
  const prevPos = window.lab.camera.position.clone();
  const prevQuat = window.lab.camera.quaternion.clone();
  for (let i = 0; i < 48; i++) {
    window.lab.step(1 / 60, 1);
    const dp = window.lab.camera.position.distanceTo(prevPos);
    const dq = 2 * Math.acos(Math.min(1, Math.abs(window.lab.camera.quaternion.dot(prevQuat)))) * (180 / Math.PI);
    if (dp > maxPosStep) maxPosStep = dp;
    if (dq > maxRotDeg) maxRotDeg = dq;
    prevPos.copy(window.lab.camera.position);
    prevQuat.copy(window.lab.camera.quaternion);
  }
  return { maxPosStep: +maxPosStep.toFixed(3), maxRotDeg: +maxRotDeg.toFixed(2) };
});
const pushState = await page.evaluate(() => ({
  shinra: window.lab.spells.__shinra,
  fallen: window.lab.ruin?.fallen ?? 0,
}));
await page.screenshot({ path: join(outDir, '_verify_shinra_push.png') });

// Advance through full push + descend to touchdown
await page.evaluate(() => window.lab.step(1 / 60, 210));
const finalState = await page.evaluate(() => ({
  shinra: window.lab.spells.__shinra,
  aloft: window.lab.walker?.aloft ?? null,
  fallen: window.lab.ruin?.fallen ?? 0,
  errors: window.lab.errors,
  build: document.getElementById('ver')?.textContent,
}));
await page.screenshot({ path: join(outDir, '_verify_shinra_aftermath.png') });

const superFallenDelta = (finalState.fallen ?? 0) - (beforeSuper.fallen ?? 0);
const checks = {
  keyXSelectedShinra: hudCheck.selectedKey === 'shinra' && hudCheck.lastKeyCap === 'X' && hudCheck.count === 21,
  hudFitsViewport: hudCheck.fitsViewport,
  instantPulseWorks: pulseCheck.mid.mode === 'pulse' && pulseCheck.mid.phase === 'pulse' && pulseCheck.end.phase === 'idle' && pulseCheck.fallenDelta > 0,
  ascendedAloft: ascendState.shinra.altitude > 10 && ascendState.aloft !== null,
  enteredPush: pushState.shinra.mode === 'super' && pushState.shinra.phase === 'push' && pushState.shinra.struck === true,
  massiveCraterCreated: (finalState.shinra.craterDepth ?? 0) > 1.8,
  multiWaveDestruction: (finalState.shinra.blastCount ?? 0) >= 20 && superFallenDelta > 200,
  smoothCameraTransition: ascendSmooth.maxPosStep < 1.2 && pushSmooth.maxPosStep < 1.2,
  cleanTouchdownAndIdle: finalState.shinra.phase === 'idle' && !finalState.shinra.active && !finalState.shinra.locked && finalState.shinra.viewK === 0 && finalState.aloft === null,
  zeroErrors: (finalState.errors?.length ?? 0) === 0 && pageErrors.length === 0,
};

const report = {
  ok: Object.values(checks).every(Boolean),
  build: finalState.build,
  checks,
  hudCheck,
  pulseCheck,
  ascendSmooth,
  ascendState,
  pushSmooth,
  pushState,
  finalState,
  superFallenDelta,
  pageErrors: [...new Set(pageErrors)],
};

console.log(JSON.stringify(report, null, 2));
await writeFile(join(outDir, '_shinra_verify.json'), `${JSON.stringify(report, null, 2)}\n`, 'utf8');

await browser.close();
server.close();
if (!report.ok) process.exitCode = 1;
