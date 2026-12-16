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

const edge = process.env.CHROME || 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const browser = await chromium.launch({
  executablePath: edge,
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
  await page.evaluate(() => { window.lab.begin?.(); window.lab.step(1 / 60, 90); });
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
    blue: window.lab.spells.__blue,
    selected: window.lab.spells.keys()[window.lab.spells.selected],
    third: window.lab.third,
    frameErrors: window.lab.errors.slice(-8),
    body: document.body.className,
  }));
  const shot = (name) => page.screenshot({ path: `_verify_blue_${name}.png` });
  const settle = () => page.evaluate(() => { window.lab.spells.reset(); window.lab.step(1 / 60, 34); });
  const until = async (phase, max = 180) => page.evaluate(({ wanted, limit }) => {
    let n = 0;
    while (n < limit) {
      window.lab.step(1 / 60, 1);
      n++;
      if (window.lab.spells.__blue.phase === wanted) break;
    }
    return { n, blue: window.lab.spells.__blue };
  }, { wanted: phase, limit: max });

  await pick('blue');
  await page.evaluate(() => { window.lab.third = false; window.lab.step(1 / 60, 3); });
  await down();
  await step(76);
  const firstCharge = await state();
  await shot('first_charge');
  await up();
  await step(3);
  const firstFlight = await state();
  await shot('first_flight');
  const firstHit = await until('impact', 140);
  await step(16);
  const firstImpact = await state();
  await shot('first_impact');
  const firstEnded = await until('idle', 680);
  const firstCleanup = await state();
  await shot('first_end');

  await settle();
  await page.evaluate(() => { window.lab.third = true; window.lab.step(1 / 60, 8); });
  await down();
  await step(58);
  const thirdCharge = await state();
  await shot('third_charge');
  await up();
  const thirdHit = await until('impact', 180);
  await step(13);
  const thirdImpact = await state();
  await shot('third_impact');
  const thirdEnded = await until('idle', 680);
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
  await until('idle', 680);

  await settle();
  await down();
  await step(22);
  await pick('red');
  await step(28);
  const switchedAway = await state();

  await settle();
  await pick('blue');
  await down();
  await step(1);
  await up();
  await step(4);
  const tapRelease = await state();
  await until('idle', 680);
  await step(200);

  await down();
  await step(18);
  await page.evaluate(() => { window.lab.spells.reset(); window.lab.step(1 / 60, 32); });
  const resetState = await state();

  const history = resetState.blue.history;
  const count = (what) => history.filter((e) => e.what === what).length;
  const checks = {
    firstCharge: firstCharge.blue.phase === 'charge' && firstCharge.blue.source === 'first-palm' && firstCharge.blue.lens,
    firstFlight: firstFlight.blue.phase === 'flight' && firstFlight.blue.fired > 0,
    firstImpact: firstImpact.blue.phase === 'impact' && firstImpact.blue.impacted > 0,
    firstEnded: firstEnded.n < 680 && firstCleanup.blue.phase === 'idle',
    thirdCharge: thirdCharge.blue.phase === 'charge' && thirdCharge.blue.source === 'third-palm' && thirdCharge.blue.third,
    thirdImpact: thirdImpact.blue.phase === 'impact',
    thirdEnded: thirdEnded.n < 680 && thirdCleanup.blue.phase === 'idle',
    viewSwitch: viewFirst.blue.source === 'first-palm' && viewThird.blue.source === 'third-palm' && viewBackFirst.blue.source === 'first-palm',
    switchCancel: switchedAway.blue.phase === 'idle' && !switchedAway.blue.attractOwned && !switchedAway.blue.lens,
    tapRelease: tapRelease.blue.phase === 'flight' && tapRelease.blue.fired >= 4,
    resetClean: resetState.blue.phase === 'idle' && !resetState.blue.attractOwned && !resetState.blue.lens && resetState.selected === 'blue',
    cues: count('blueChargeStart') >= 4
      && count('blueRelease') >= 4
      && count('blueImpact') >= 4
      && count('blueCancel') >= 2
      && count('blueEnd') >= 4,
    noFrameErrors: firstCleanup.frameErrors.length === 0 && thirdCleanup.frameErrors.length === 0 && resetState.frameErrors.length === 0,
  };

  console.log('first-charge', JSON.stringify(firstCharge));
  console.log('first-flight', JSON.stringify(firstFlight));
  console.log('first-impact', JSON.stringify(firstImpact));
  console.log('first-end', JSON.stringify({ frames: firstEnded.n, state: firstCleanup }));
  console.log('third-charge', JSON.stringify(thirdCharge));
  console.log('third-impact', JSON.stringify(thirdImpact));
  console.log('third-end', JSON.stringify({ frames: thirdEnded.n, state: thirdCleanup }));
  console.log('view-switch', JSON.stringify({ viewFirst, viewThird, viewBackFirst }));
  console.log('switch-cancel', JSON.stringify(switchedAway));
  console.log('tap-release', JSON.stringify(tapRelease));
  console.log('reset', JSON.stringify(resetState));
  console.log('cue-counts', JSON.stringify({
    chargeStart: count('blueChargeStart'),
    release: count('blueRelease'),
    impact: count('blueImpact'),
    cancel: count('blueCancel'),
    end: count('blueEnd'),
  }));
  console.log('checks', JSON.stringify(checks));
  console.log('page-errors', JSON.stringify([...new Set(pageErrors)]));
  console.log('build', await page.evaluate(() => document.getElementById('ver')?.textContent));
  if (Object.values(checks).some((v) => !v) || pageErrors.length) process.exitCode = 1;
} finally {
  await browser.close();
  server.close();
}
