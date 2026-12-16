import { chromium } from 'playwright-core';
import { createServer } from 'node:http';
import { createReadStream, existsSync, mkdirSync, statSync } from 'node:fs';
import { extname, join, normalize, resolve } from 'node:path';
import { writeFile } from 'node:fs/promises';

const root = resolve('dist');
const outDir = resolve('AI_HANDOFF/evidence/KIRIN');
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

// 1. Check spell registration, KeyK selection, and HUD medallion layout
const hudCheck = await page.evaluate(() => {
  window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyK', bubbles: true }));
  window.lab.step(1 / 60, 4);
  const keys = window.lab.spells.keys();
  const row = document.querySelector('#spells .row');
  const items = [...document.querySelectorAll('#spells .spell')];
  const lastRect = items.at(-1)?.getBoundingClientRect();
  const rowRect = row?.getBoundingClientRect();
  return {
    count: keys.length,
    selectedIndex: window.lab.spells.selected,
    selectedKey: keys[window.lab.spells.selected],
    spellName: document.querySelector('#spells .name')?.textContent,
    lastKeyCap: items.at(-1)?.querySelector('i')?.textContent,
    rowRight: rowRect ? +rowRect.right.toFixed(1) : null,
    lastRight: lastRect ? +lastRect.right.toFixed(1) : null,
    viewportWidth: window.innerWidth,
    fitsViewport: lastRect ? lastRect.right <= window.innerWidth - 4 : false,
  };
});

// 2. Test early-release cancel (< 0.52s)
const cancelCheck = await page.evaluate(() => {
  window.lab.teleport(0, -10, -22, 19.9);
  window.lab.renderer.domElement.dispatchEvent(new MouseEvent('mousedown', { button: 0, bubbles: true }));
  window.lab.step(1 / 60, 14);
  const mid = window.lab.spells.__kirin;
  window.dispatchEvent(new MouseEvent('mouseup', { button: 0, bubbles: true }));
  window.lab.step(1 / 60, 10);
  const after = window.lab.spells.__kirin;
  return { mid, after };
});

// 3. Position facing the village keep/buildings for real destruction & crater test
await page.evaluate(() => {
  window.lab.spells.reset();
  window.lab.step(1 / 60, 12);
  const idx = window.lab.spells.keys().indexOf('kirin');
  window.lab.spells.select(idx);
  // Stand near (6, -6) looking directly toward the keep & hamlet at (-16, 18)
  window.lab.teleport(6, -6, -16, 18);
  window.lab.follow.pitch = -0.06;
  window.lab.third = false;
  window.lab.step(1 / 60, 12);
});

const beforeMetrics = await page.evaluate(() => ({
  fallen: window.lab.ruin?.fallen ?? 0,
  resting: window.lab.ruin?.resting ?? 0,
}));

// Start gathering Kirin (hold LMB for 1.55s -> 93 frames)
await page.evaluate(() => {
  window.lab.renderer.domElement.dispatchEvent(new MouseEvent('mousedown', { button: 0, bubbles: true }));
  window.lab.step(1 / 60, 92);
});
const gatherState = await page.evaluate(() => ({
  kirin: window.lab.spells.__kirin,
  hands: window.lab.staff?.handsDebug?.pose ?? null,
  handsVisible: window.lab.staff?.handsDebug?.visible ?? false,
}));
// Tilt slightly up so gather screenshot shows both raised hand + emerging Kirin in thundercloud
await page.evaluate(() => {
  window.lab.follow.pitch = 0.32;
  window.lab.step(1 / 60, 4);
});
await page.screenshot({ path: join(outDir, '_verify_kirin_gather.png') });

// Release LMB -> triggers manifest (Kirin roaring in storm cloud!)
// Sample camera smoothness frame-by-frame across manifest -> dive -> impact -> after!
const camSmooth = await page.evaluate(() => {
  window.dispatchEvent(new MouseEvent('mouseup', { button: 0, bubbles: true }));
  let maxPosStep = 0;
  let maxRotDeg = 0;
  const prevPos = window.lab.camera.position.clone();
  const prevQuat = window.lab.camera.quaternion.clone();
  const sample = (n) => {
    for (let i = 0; i < n; i++) {
      window.lab.step(1 / 60, 1);
      const dp = window.lab.camera.position.distanceTo(prevPos);
      const dq = 2 * Math.acos(Math.min(1, Math.abs(window.lab.camera.quaternion.dot(prevQuat)))) * (180 / Math.PI);
      if (dp > maxPosStep) maxPosStep = dp;
      if (dq > maxRotDeg) maxRotDeg = dq;
      prevPos.copy(window.lab.camera.position);
      prevQuat.copy(window.lab.camera.quaternion);
    }
  };
  sample(22);
  return { maxPosStep: +maxPosStep.toFixed(3), maxRotDeg: +maxRotDeg.toFixed(2) };
});
const manifestState = await page.evaluate(() => window.lab.spells.__kirin);
await page.screenshot({ path: join(outDir, '_verify_kirin_manifest.png') });

// Advance into dive (frame-by-frame smoothness check)
const diveSmooth = await page.evaluate(() => {
  let maxPosStep = 0;
  let maxRotDeg = 0;
  const prevPos = window.lab.camera.position.clone();
  const prevQuat = window.lab.camera.quaternion.clone();
  for (let i = 0; i < 20; i++) {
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
const diveState = await page.evaluate(() => window.lab.spells.__kirin);
await page.screenshot({ path: join(outDir, '_verify_kirin_dive.png') });

// Advance right into peak impact!
await page.evaluate(() => window.lab.step(1 / 60, 18));
const impactState = await page.evaluate(() => ({
  kirin: window.lab.spells.__kirin,
  fallen: window.lab.ruin?.fallen ?? 0,
}));
await page.screenshot({ path: join(outDir, '_verify_kirin_impact.png') });

// Advance to aftermath (crater + debris + crackling residual arcs)
await page.evaluate(() => window.lab.step(1 / 60, 110));
const afterState = await page.evaluate(() => ({
  kirin: window.lab.spells.__kirin,
  fallen: window.lab.ruin?.fallen ?? 0,
}));
await page.screenshot({ path: join(outDir, '_verify_kirin_aftermath.png') });

// Advance to complete idle return
await page.evaluate(() => window.lab.step(1 / 60, 180));
const finalState = await page.evaluate(() => ({
  kirin: window.lab.spells.__kirin,
  fallen: window.lab.ruin?.fallen ?? 0,
  errors: window.lab.errors,
  build: document.getElementById('ver')?.textContent,
}));

// Also verify 3rd-person arm pose works cleanly
const thirdCheck = await page.evaluate(() => {
  window.lab.spells.reset();
  window.lab.step(1 / 60, 10);
  window.lab.spells.select(window.lab.spells.keys().indexOf('kirin'));
  window.lab.third = true;
  window.lab.renderer.domElement.dispatchEvent(new MouseEvent('mousedown', { button: 0, bubbles: true }));
  window.lab.step(1 / 60, 20);
  const pose = window.lab.me?.debug?.handPose ?? null;
  window.dispatchEvent(new MouseEvent('mouseup', { button: 0, bubbles: true }));
  window.lab.step(1 / 60, 10);
  return { pose, activeAfterCancel: window.lab.spells.__kirin.active };
});

const fallenDelta = (finalState.fallen ?? 0) - (beforeMetrics.fallen ?? 0);
const checks = {
  keyKSelectedKirin: hudCheck.selectedKey === 'kirin' && hudCheck.lastKeyCap === 'K' && hudCheck.count === 20,
  hudFitsViewport: hudCheck.fitsViewport,
  earlyCancelWorks: cancelCheck.mid.phase === 'gather' && cancelCheck.after.phase === 'idle' && !cancelCheck.after.active,
  firstPersonHandPose: gatherState.hands === 'kirinCharge' && gatherState.handsVisible === true,
  thirdPersonHandPose: thirdCheck.pose === 'kirinCharge' && thirdCheck.activeAfterCancel === false,
  enteredManifest: manifestState.phase === 'manifest',
  enteredDive: diveState.phase === 'dive' || diveState.phase === 'impact',
  enteredImpact: impactState.kirin.phase === 'impact' && impactState.kirin.struck === true,
  deepCraterCreated: (finalState.kirin.craterDepth ?? impactState.kirin.craterDepth ?? 0) > 1.8 || (impactState.kirin.craterDepth ?? 0) > 1.8,
  multiBlastExecuted: (impactState.kirin.blastCount ?? 0) >= 1 && (afterState.kirin.blastCount ?? 0) >= 6,
  structuresDestroyed: fallenDelta > 0,
  smoothCameraTransition: camSmooth.maxPosStep < 1.2 && diveSmooth.maxPosStep < 1.2,
  cleanReturnToIdle: finalState.kirin.phase === 'idle' && !finalState.kirin.active && !finalState.kirin.locked && finalState.kirin.viewK === 0,
  zeroErrors: (finalState.errors?.length ?? 0) === 0 && pageErrors.length === 0,
};

const report = {
  ok: Object.values(checks).every(Boolean),
  build: finalState.build,
  checks,
  camSmooth,
  diveSmooth,
  hudCheck,
  cancelCheck,
  gatherState,
  manifestState,
  diveState,
  impactState,
  afterState,
  finalState,
  thirdCheck,
  fallenDelta,
  pageErrors: [...new Set(pageErrors)],
};

console.log(JSON.stringify(report, null, 2));
await writeFile(join(outDir, '_kirin_verify.json'), `${JSON.stringify(report, null, 2)}\n`, 'utf8');

await browser.close();
server.close();
if (!report.ok) process.exitCode = 1;
