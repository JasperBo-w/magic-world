import { chromium } from 'playwright-core';
import { createServer } from 'node:http';
import { createReadStream, existsSync, mkdirSync, statSync } from 'node:fs';
import { extname, join, normalize, resolve } from 'node:path';
import { writeFile } from 'node:fs/promises';

const root = resolve('dist');
const outDir = resolve('AI_HANDOFF/evidence/BABYLON_JCE');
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
  window.lab.step(1 / 60, 24);
});

// 1. Check 23-medallion HUD layout & KeyZ/KeyJ hotkeys
const hudCheck = await page.evaluate(() => {
  window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyZ', bubbles: true }));
  window.lab.step(1 / 60, 4);
  const zKey = window.lab.spells.keys()[window.lab.spells.selected];
  const zName = document.querySelector('#spells .name')?.textContent;
  window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyJ', bubbles: true }));
  window.lab.step(1 / 60, 4);
  const jKey = window.lab.spells.keys()[window.lab.spells.selected];
  const jName = document.querySelector('#spells .name')?.textContent;
  const items = [...document.querySelectorAll('#spells .spell')];
  const lastRect = items.at(-1)?.getBoundingClientRect();
  return {
    count: window.lab.spells.keys().length,
    zKey, zName,
    jKey, jName,
    cap22: items[21]?.querySelector('i')?.textContent,
    cap23: items[22]?.querySelector('i')?.textContent,
    lastRight: lastRect ? +lastRect.right.toFixed(1) : null,
    viewportWidth: window.innerWidth,
    fitsViewport: lastRect ? lastRect.right <= 1135 : false,
  };
});

// 2. Test Spell #22: Gate of Babylon (KeyZ) — Left-click Barrage under Starry Night for dramatic gold contrast
await page.evaluate(() => {
  window.lab.setNight(true, true);
  window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyZ', bubbles: true }));
  window.lab.third = true;
  window.lab.teleport(-4, 10, -22, 19.9);
  window.lab.follow.pitch = -0.05;
  window.lab.step(1 / 60, 12);
});
const beforeBabylon = await page.evaluate(() => window.lab.ruin?.fallen ?? 0);
const babylonBarrage = await page.evaluate(() => {
  const dom = window.lab.renderer.domElement;
  dom.dispatchEvent(new MouseEvent('mousedown', { button: 0, bubbles: true }));
  window.lab.step(1 / 60, 82);
  return window.lab.spells.__babylon;
});
// Pull camera slightly back-right so all 22 golden portals + flying golden swords + village explosions are framed!
await page.evaluate(() => {
  window.lab.view([4, 5.2, 5.5], [-18, 4.5, 18.5]);
  window.lab.step(1 / 60, 4);
});
await page.screenshot({ path: join(outDir, '_verify_babylon_barrage.png') });
const babylonAfter = await page.evaluate(() => {
  window.lab.view(null);
  window.dispatchEvent(new MouseEvent('mouseup', { button: 0, bubbles: true }));
  window.lab.step(1 / 60, 68);
  return { state: window.lab.spells.__babylon, fallen: window.lab.ruin?.fallen ?? 0 };
});

// 2b. Verify aiming UP into the sky shoots swords UPWARD along the 3D crosshair dot (never clamped to ground!)
await page.evaluate(() => {
  window.lab.spells.reset();
  window.lab.setNight(true, true);
  window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyZ', bubbles: true }));
  window.lab.third = false;
  window.lab.teleport(0, 20, 0, -20);
  window.lab.follow.pitch = -0.62; // aim high up into the starry sky!
  window.lab.step(1 / 60, 12);
});
const babylonSkyAim = await page.evaluate(() => {
  const dom = window.lab.renderer.domElement;
  dom.dispatchEvent(new MouseEvent('mousedown', { button: 0, bubbles: true }));
  window.lab.step(1 / 60, 48);
  const st = window.lab.spells.__babylon;
  window.dispatchEvent(new MouseEvent('mouseup', { button: 0, bubbles: true }));
  window.lab.step(1 / 60, 10);
  return st;
});

// 3. Test Spell #22 Right-Click: Ea (Sword of Rupture / Enuma Elish)
await page.evaluate(() => {
  window.lab.spells.reset();
  window.lab.ruin?.reset?.();
  window.lab.setNight(true, true);
  window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyZ', bubbles: true }));
  window.lab.third = true;
  window.lab.teleport(-2, 12, -22, 19.9);
  window.lab.step(1 / 60, 20);
});
const beforeEa = await page.evaluate(() => window.lab.ruin?.fallen ?? 0);
const eaMid = await page.evaluate(() => {
  const dom = window.lab.renderer.domElement;
  dom.dispatchEvent(new MouseEvent('mousedown', { button: 2, bubbles: true }));
  window.lab.step(1 / 60, 74);
  const chargeState = window.lab.spells.__babylon;
  window.dispatchEvent(new MouseEvent('mouseup', { button: 2, bubbles: true }));
  window.lab.step(1 / 60, 26);
  return { chargeState, fireState: window.lab.spells.__babylon };
});
await page.screenshot({ path: join(outDir, '_verify_babylon_ea.png') });
const eaAfter = await page.evaluate(() => {
  window.lab.step(1 / 60, 100);
  return { state: window.lab.spells.__babylon, fallen: window.lab.ruin?.fallen ?? 0 };
});

// 4. Test Spell #23: Judgement Cut End (KeyJ) — Short-tap Quick Cut + Full Delayed-Shatter JCE
await page.evaluate(() => {
  window.lab.spells.reset();
  window.lab.ruin?.reset?.();
  window.lab.setNight(true, true);
  window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyJ', bubbles: true }));
  window.lab.third = true;
  window.lab.teleport(-4, 10, -22, 19.9);
  window.lab.step(1 / 60, 24);
});
// Short tap test
const jceQuick = await page.evaluate(() => {
  const dom = window.lab.renderer.domElement;
  dom.dispatchEvent(new MouseEvent('mousedown', { button: 0, bubbles: true }));
  window.lab.step(1 / 60, 12);
  window.dispatchEvent(new MouseEvent('mouseup', { button: 0, bubbles: true }));
  window.lab.step(1 / 60, 20);
  const mid = window.lab.spells.__jce;
  window.lab.step(1 / 60, 50);
  return { mid, end: window.lab.spells.__jce };
});

// Full Judgement Cut End — verify delayed collapse AFTER Yamato sheath click!
await page.evaluate(() => {
  window.lab.spells.reset();
  window.lab.ruin?.reset?.();
  window.lab.setNight(true, true);
  window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyJ', bubbles: true }));
  window.lab.third = true;
  window.lab.teleport(-2, 10, -22, 19.9);
  window.lab.step(1 / 60, 32);
});
const beforeJce = await page.evaluate(() => window.lab.ruin?.fallen ?? 0);
const jceWeb = await page.evaluate(() => {
  const dom = window.lab.renderer.domElement;
  dom.dispatchEvent(new MouseEvent('mousedown', { button: 0, bubbles: true }));
  window.lab.step(1 / 60, 62);
  window.dispatchEvent(new MouseEvent('mouseup', { button: 0, bubbles: true }));
  let maxPosStep = 0;
  const prevPos = window.lab.camera.position.clone();
  for (let i = 0; i < 88; i++) {
    window.lab.step(1 / 60, 1);
    const dp = window.lab.camera.position.distanceTo(prevPos);
    if (dp > maxPosStep) maxPosStep = dp;
    prevPos.copy(window.lab.camera.position);
  }
  return {
    state: window.lab.spells.__jce,
    fallenBeforeShatter: window.lab.ruin?.fallen ?? 0,
    maxPosStep: +maxPosStep.toFixed(3),
  };
});
await page.screenshot({ path: join(outDir, '_verify_jce_web.png') });

// Step past sheath click into full spatial shatter!
const jceShatter = await page.evaluate(() => {
  window.lab.step(1 / 60, 42);
  const peak = window.lab.spells.__jce;
  return { peak, fallenMid: window.lab.ruin?.fallen ?? 0 };
});
await page.screenshot({ path: join(outDir, '_verify_jce_shatter.png') });

const jceEnd = await page.evaluate(() => {
  window.lab.step(1 / 60, 145);
  return { state: window.lab.spells.__jce, fallen: window.lab.ruin?.fallen ?? 0 };
});

const checks = {
  hud23MedallionsFit: hudCheck.count === 23 && hudCheck.zKey === 'babylon' && hudCheck.jKey === 'jce' && hudCheck.cap22 === 'Z' && hudCheck.cap23 === 'J' && hudCheck.fitsViewport,
  babylonBarrageFiresAndDestroys: babylonBarrage.launched >= 10 && babylonAfter.fallen - beforeBabylon > 0,
  babylonFollows3DCrosshairUpward: babylonSkyAim.launched >= 6 && babylonSkyAim.lastDir[1] > 0.42 && babylonSkyAim.impacted === 0,
  babylonEaFiresAndDestroys: eaMid.fireState.phase === 'eaFire' && eaMid.fireState.eaBursts >= 3 && eaAfter.fallen - beforeEa > 0 && eaAfter.state.phase === 'idle',
  jceQuickCutWorks: jceQuick.mid.phase === 'quick' && jceQuick.end.phase === 'idle',
  jceWebHoldsBeforeShatter: (jceWeb.state.phase === 'slash' || jceWeb.state.phase === 'pause') && jceWeb.fallenBeforeShatter === beforeJce && jceWeb.maxPosStep < 2.2,
  jceSheathAndDelayedShatter: jceShatter.peak.sheathClicked && jceShatter.peak.shatterDone && jceEnd.fallen - beforeJce > 0 && jceEnd.state.phase === 'idle',
  zeroErrors: pageErrors.length === 0,
};

const result = {
  checks,
  passed: Object.values(checks).filter(Boolean).length,
  total: Object.keys(checks).length,
  hudCheck,
  babylonBarrage,
  babylonSkyAim,
  babylonFallenDelta: babylonAfter.fallen - beforeBabylon,
  eaMid,
  eaFallenDelta: eaAfter.fallen - beforeEa,
  jceQuick,
  jceWeb,
  jceShatter,
  jceFallenDelta: jceEnd.fallen - beforeJce,
  jceEnd,
  pageErrors,
};

await writeFile(join(outDir, '_babylon_jce_report.json'), JSON.stringify(result, null, 2));
console.log(JSON.stringify(result, null, 2));

await browser.close();
server.close();
process.exit(result.passed === result.total ? 0 : 1);
