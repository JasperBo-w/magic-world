import { chromium } from 'playwright-core';
import { createServer } from 'node:http';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { extname, join, normalize, resolve } from 'node:path';

const root = resolve('dist');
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
  const text = m.text();
  if ((m.type() === 'error' || /shader|webgl|three/i.test(text)) && !/Failed to load resource/.test(text)) {
    pageErrors.push(m.type().toUpperCase() + ' ' + text.slice(0, 500));
  }
});

try {
  await page.goto(`http://127.0.0.1:${server.address().port}/?sandbox&capture`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.lab?.ready && window.lab.spells && window.lab.step, null, { timeout: 60000 });
  await page.evaluate(() => {
    window.lab.begin?.();
    window.lab.walker.pitch = 0;
    window.__redImpactCalls = { blast: 0, heave: 0 };
    const ruin = window.lab.ruin;
    if (ruin) {
      const blast = ruin.blast;
      const heave = ruin.heave;
      ruin.blast = function (...args) {
        window.__redImpactCalls.blast++;
        return blast.apply(this, args);
      };
      ruin.heave = function (...args) {
        window.__redImpactCalls.heave++;
        return heave.apply(this, args);
      };
    }
    window.lab.step(1 / 60, 90);
  });
  await page.evaluate(() => {
    const dom = window.lab.renderer.domElement;
    Object.defineProperty(document, 'pointerLockElement', { get: () => dom, configurable: true });
  });

  const step = (n) => page.evaluate((k) => window.lab.step(1 / 60, k), n);
  const down = () => page.evaluate(() => window.lab.renderer.domElement.dispatchEvent(new MouseEvent('mousedown', { button: 0, bubbles: true })));
  const up = () => page.evaluate(() => window.dispatchEvent(new MouseEvent('mouseup', { button: 0, bubbles: true })));
  const pick = (key) => page.evaluate((k) => {
    const i = window.lab.spells.keys().indexOf(k);
    window.lab.spells.select(i);
    return i;
  }, key);
  const state = () => page.evaluate(() => ({
    red: window.lab.spells.__red,
    cast: { ...window.lab.spells.cast },
    hand: window.lab.staff?.handsDebug?.right?.pose,
    selected: window.lab.spells.keys()[window.lab.spells.selected],
    third: window.lab.third,
    impactCalls: window.__redImpactCalls,
    frameErrors: window.lab.errors.slice(-8),
    body: document.body.className,
  }));
  const shot = (name) => page.screenshot({ path: `_verify_red_${name}.png` });
  const settle = () => page.evaluate(() => {
    window.lab.spells.reset();
    window.lab.walker.pitch = 0;
    window.lab.step(1 / 60, 34);
  });
  const until = async (phase, max = 220) => page.evaluate(({ wanted, limit }) => {
    let n = 0;
    while (n < limit) {
      window.lab.step(1 / 60, 1);
      n++;
      if (window.lab.spells.__red.phase === wanted) break;
    }
    return { n, red: window.lab.spells.__red };
  }, { wanted: phase, limit: max });

  await pick('red');
  await page.evaluate(() => { window.lab.third = false; window.lab.walker.pitch = 0; window.lab.step(1 / 60, 4); });
  await down();
  await step(84);
  const firstCharge = await state();
  await shot('first_charge');
  await up();
  await step(4);
  const firstFlight = await state();
  const dirCheck = await page.evaluate(() => {
    const red = window.lab.spells.__red;
    const d = new window.lab.THREE.Vector3();
    window.lab.camera.getWorldDirection(d);
    const shot = new window.lab.THREE.Vector3(red.target[0] - red.finger[0], red.target[1] - red.finger[1], red.target[2] - red.finger[2]).normalize();
    return +shot.dot(d).toFixed(4);
  });
  await shot('first_flight');
  await step(13);
  const firstReturn = await state();
  const firstHit = await until('impact', 180);
  await step(9);
  const firstImpact = await state();
  await shot('first_impact');
  const firstEnded = await until('idle', 220);
  const firstCleanup = await state();
  await shot('first_end');

  await settle();
  await page.evaluate(() => { window.lab.third = true; window.lab.step(1 / 60, 10); });
  await down();
  await step(64);
  const thirdCharge = await state();
  await shot('third_charge');
  await up();
  const thirdHit = await until('impact', 180);
  await step(10);
  const thirdImpact = await state();
  await shot('third_impact');
  const thirdEnded = await until('idle', 220);
  const thirdCleanup = await state();

  await settle();
  await page.evaluate(() => { window.lab.third = false; window.lab.step(1 / 60, 4); });
  await down();
  await step(24);
  const viewFirst = await state();
  await page.evaluate(() => { window.lab.third = true; window.lab.step(1 / 60, 6); });
  const viewThird = await state();
  await page.evaluate(() => { window.lab.third = false; window.lab.step(1 / 60, 6); });
  const viewBackFirst = await state();
  await up();
  await until('idle', 320);

  await settle();
  await down();
  await step(24);
  await pick('blue');
  await step(18);
  const switchedAway = await state();

  await settle();
  await pick('red');
  await down();
  await step(80);
  await up();
  await until('idle', 280);
  const afterCooldownWindow = await state();
  await down();
  await step(4);
  const cooldownBlocked = await state();
  await up();
  await step(120);

  await down();
  await step(20);
  await page.evaluate(() => { window.lab.spells.reset(); window.lab.step(1 / 60, 32); });
  const resetState = await state();

  const history = resetState.red.history;
  const count = (what) => history.filter((e) => e.what === what).length;
  const checks = {
    firstCharge: firstCharge.red.phase === 'charge'
      && firstCharge.red.source === 'first-red-charge'
      && firstCharge.red.gesture === 'red'
      && firstCharge.red.charge > 0.95
      && firstCharge.red.lens
      && firstCharge.hand === 'red',
    firstFlight: firstFlight.red.phase === 'flight'
      && firstFlight.red.fired > 0
      && firstFlight.red.gesture === 'redReturn'
      && firstFlight.cast.key === 'red',
    firstReturn: firstReturn.red.gesture === 'redIdle' && firstReturn.cast.gesture === 'redIdle',
    firstImpact: firstImpact.red.phase === 'impact'
      && firstImpact.red.impacted > 0
      && firstImpact.impactCalls.blast > 0
      && firstImpact.impactCalls.heave > 0,
    firstEnded: firstEnded.n < 220
      && firstCleanup.red.phase === 'idle'
      && !firstCleanup.red.lens
      && firstCleanup.red.gesture === '',
    thirdCharge: thirdCharge.red.phase === 'charge'
      && thirdCharge.red.source === 'third-red-charge'
      && thirdCharge.red.third
      && thirdCharge.red.gesture === 'red',
    thirdImpact: thirdImpact.red.phase === 'impact' && thirdImpact.red.impacted > 0,
    thirdEnded: thirdEnded.n < 220
      && thirdCleanup.red.phase === 'idle'
      && !thirdCleanup.red.lens
      && thirdCleanup.red.gesture === '',
    viewSwitch: viewFirst.red.source === 'first-red-charge'
      && viewThird.red.source === 'third-red-charge'
      && viewBackFirst.red.source === 'first-red-charge',
    switchCancel: switchedAway.red.phase === 'idle'
      && !switchedAway.red.lens
      && switchedAway.selected === 'blue',
    cooldown: afterCooldownWindow.red.phase === 'idle'
      && afterCooldownWindow.red.cooldown > 0
      && cooldownBlocked.red.phase === 'idle',
    resetClean: resetState.red.phase === 'idle'
      && !resetState.red.lens
      && !resetState.red.visible,
    direction: dirCheck > 0.98,
    cues: count('redChargeStart') >= 5
      && count('redCharged') >= 2
      && count('redRelease') >= 3
      && count('redImpact') >= 3
      && count('redCancel') >= 1
      && count('redEnd') >= 3,
    noFrameErrors: firstCleanup.frameErrors.length === 0
      && thirdCleanup.frameErrors.length === 0
      && resetState.frameErrors.length === 0,
  };

  console.log('first-charge', JSON.stringify(firstCharge));
  console.log('first-flight', JSON.stringify(firstFlight));
  console.log('first-return', JSON.stringify(firstReturn));
  console.log('first-impact', JSON.stringify(firstImpact));
  console.log('first-end', JSON.stringify({ frames: firstEnded.n, state: firstCleanup }));
  console.log('third-charge', JSON.stringify(thirdCharge));
  console.log('third-impact', JSON.stringify(thirdImpact));
  console.log('third-end', JSON.stringify({ frames: thirdEnded.n, state: thirdCleanup }));
  console.log('view-switch', JSON.stringify({ viewFirst, viewThird, viewBackFirst }));
  console.log('switch-cancel', JSON.stringify(switchedAway));
  console.log('cooldown', JSON.stringify({ afterCooldownWindow, cooldownBlocked }));
  console.log('reset', JSON.stringify(resetState));
  console.log('direction-dot', dirCheck);
  console.log('cue-counts', JSON.stringify({
    chargeStart: count('redChargeStart'),
    charged: count('redCharged'),
    release: count('redRelease'),
    impact: count('redImpact'),
    cancel: count('redCancel'),
    end: count('redEnd'),
  }));
  console.log('checks', JSON.stringify(checks));
  console.log('page-errors', JSON.stringify([...new Set(pageErrors)]));
  console.log('build', await page.evaluate(() => document.getElementById('ver')?.textContent));
  if (Object.values(checks).some((v) => !v) || pageErrors.length) process.exitCode = 1;
} finally {
  await browser.close();
  server.close();
}
