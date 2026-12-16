import { chromium } from 'playwright-core';
import { createServer } from 'node:http';
import { createReadStream, existsSync, mkdirSync, statSync } from 'node:fs';
import { extname, join, normalize, resolve } from 'node:path';
import { writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';

const root = resolve('dist');
const outDir = resolve('AI_HANDOFF/evidence/flight');
mkdirSync(outDir, { recursive: true });

const types = {
  '.webp': 'image/webp',
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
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
const baseUrl = `http://127.0.0.1:${server.address().port}`;

const browser = await chromium.launch({
  executablePath: process.env.CHROME || 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  headless: true,
  args: ['--mute-audio', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--enable-gpu', '--enable-unsafe-swiftshader', '--enable-unsafe-webgpu'],
});

const pageErrors = [];
const consoleErrors = [];

try {
  // 1. Third-person flight, hover, speed boost, tree clearance, dash, spell + reset, tourTown, Shinra aloft, auto-land, mid-fall catch
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('pageerror', (e) => pageErrors.push('PAGE ' + e.message));
  page.on('console', (m) => {
    if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) consoleErrors.push(m.text());
  });

  await page.goto(`${baseUrl}/?sandbox&third&capture&quality=high`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.lab?.ready && window.lab.walker && window.lab.step, null, { timeout: 90000 });

  await page.evaluate(() => {
    window.lab.begin?.();
    window.lab.teleport(0, 20, 0, -20);
    window.lab.step(1 / 60, 20);
  });

  // A. F takeoff from ground -> rises & settles into dead-still hover
  const takeoff = await page.evaluate(() => {
    const y0 = window.lab.walker.feet.y;
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyF', bubbles: true }));
    window.lab.step(1 / 60, 2);
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyF', bubbles: true }));
    window.lab.step(1 / 60, 45);
    const tip = document.getElementById('fly-tip');
    return {
      y0: +y0.toFixed(3),
      y1: +window.lab.walker.feet.y.toFixed(3),
      vy: +window.lab.walker.vel.y.toFixed(4),
      flying: window.lab.flying,
      grounded: window.lab.walker.grounded,
      tipOn: Boolean(tip?.classList.contains('on')),
      tipText: tip?.querySelector('.w')?.textContent ?? '',
    };
  });
  assert.equal(takeoff.flying, true);
  assert.equal(takeoff.grounded, false);
  assert.equal(takeoff.tipOn, true);
  assert(takeoff.y1 > takeoff.y0 + 0.8, `Expected takeoff lift > 0.8m, got ${takeoff.y1 - takeoff.y0}`);
  assert(Math.abs(takeoff.vy) < 0.05, `Expected settled vy < 0.05, got ${takeoff.vy}`);

  // B. Space ascend > 10m, then release -> hover drift < 0.05m over 30 frames
  const ascendHover = await page.evaluate(() => {
    const yStart = window.lab.walker.feet.y;
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space', bubbles: true }));
    window.lab.step(1 / 60, 100);
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'Space', bubbles: true }));
    window.lab.step(1 / 60, 30);
    const yHover0 = window.lab.walker.feet.y;
    window.lab.step(1 / 60, 30);
    const yHover1 = window.lab.walker.feet.y;
    return {
      climb: +(yHover0 - yStart).toFixed(3),
      yHover0: +yHover0.toFixed(3),
      yHover1: +yHover1.toFixed(3),
      drift: +Math.abs(yHover1 - yHover0).toFixed(4),
      flying: window.lab.flying,
    };
  });
  assert(ascendHover.climb > 10, `Expected climb > 10m, got ${ascendHover.climb}`);
  assert(ascendHover.drift < 0.05, `Expected hover drift < 0.05m, got ${ascendHover.drift}`);
  await page.screenshot({ path: join(outDir, 'hover-third.jpg'), type: 'jpeg', quality: 90 });

  // C. WASD cruise vs Shift boost + flying over trees/town without 2D collider snag
  const cruiseAndBoost = await page.evaluate(() => {
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW', bubbles: true }));
    window.lab.step(1 / 60, 45);
    const cruiseSpeed = window.lab.walker.speed;
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'ShiftLeft', bubbles: true }));
    window.lab.step(1 / 60, 45);
    const boostSpeed = window.lab.walker.speed;
    return {
      cruiseSpeed: +cruiseSpeed.toFixed(2),
      boostSpeed: +boostSpeed.toFixed(2),
      flying: window.lab.flying,
      x: +window.lab.walker.feet.x.toFixed(2),
      y: +window.lab.walker.feet.y.toFixed(2),
      z: +window.lab.walker.feet.z.toFixed(2),
    };
  });
  assert(cruiseAndBoost.cruiseSpeed > 9.5, `Expected cruise speed > 9.5, got ${cruiseAndBoost.cruiseSpeed}`);
  assert(cruiseAndBoost.boostSpeed > 18.0, `Expected boost speed > 18.0, got ${cruiseAndBoost.boostSpeed}`);
  await page.screenshot({ path: join(outDir, 'cruise-third.jpg'), type: 'jpeg', quality: 90 });

  // Release movement and verify flying over town center + aerial view
  await page.evaluate(() => {
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'ShiftLeft', bubbles: true }));
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyW', bubbles: true }));
    window.lab.step(1 / 60, 30);
    // Fly toward East Hall over town & trees
    window.lab.teleport(38, 22, 58, 38);
    window.lab.step(1 / 60, 5);
    window.lab.setFlight(true);
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space', bubbles: true }));
    window.lab.step(1 / 60, 120);
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'Space', bubbles: true }));
    window.lab.step(1 / 60, 25);
  });
  await page.screenshot({ path: join(outDir, 'aerial-town.jpg'), type: 'jpeg', quality: 90 });

  // D. Shift tap air-dash while flying -> stays flying, hang false
  const flyDash = await page.evaluate(() => {
    const x0 = window.lab.walker.feet.x, z0 = window.lab.walker.feet.z;
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'ShiftLeft', bubbles: true }));
    window.lab.step(1 / 60, 2);
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'ShiftLeft', bubbles: true }));
    window.lab.step(1 / 60, 35);
    return {
      dist: +Math.hypot(window.lab.walker.feet.x - x0, window.lab.walker.feet.z - z0).toFixed(2),
      flying: window.lab.flying,
      hang: window.lab.walker.hang,
    };
  });
  assert(flyDash.dist >= 5.0, `Expected dash distance >= 5m, got ${flyDash.dist}`);
  assert.equal(flyDash.flying, true);
  assert.equal(flyDash.hang, false);

  // E. Cast Fireball and resetMeadow (R) while hovering -> remains hovering
  const spellAndReset = await page.evaluate(() => {
    const y0 = window.lab.walker.feet.y;
    window.lab.spells.select(0);
    window.lab.spells.press();
    window.lab.step(1 / 60, 10);
    window.lab.spells.release();
    window.lab.step(1 / 60, 20);
    window.lab.reset();
    window.lab.step(1 / 60, 10);
    return {
      yAfter: +window.lab.walker.feet.y.toFixed(3),
      yDiff: +Math.abs(window.lab.walker.feet.y - y0).toFixed(3),
      flying: window.lab.flying,
    };
  });
  assert.equal(spellAndReset.flying, true);
  assert(spellAndReset.yDiff < 0.1, `Expected hover height preserved across spell+reset, diff=${spellAndReset.yDiff}`);

  // F. tourTown (E) while flying -> lands cleanly
  const tourLanding = await page.evaluate(() => {
    window.lab.tourTown(1);
    window.lab.step(1 / 60, 4);
    const tip = document.getElementById('fly-tip');
    return {
      flying: window.lab.flying,
      grounded: window.lab.walker.grounded,
      tipOn: Boolean(tip?.classList.contains('on')),
    };
  });
  assert.equal(tourLanding.flying, false);
  assert.equal(tourLanding.grounded, true);
  assert.equal(tourLanding.tipOn, false);

  // G. Shinra long-hold (aloft takeover) started from flight -> yields flying and lands cleanly
  const shinraAloft = await page.evaluate(() => {
    window.lab.setFlight(true);
    window.lab.step(1 / 60, 40);
    const wasFlying = window.lab.flying;
    window.lab.spells.select(20); // Shinra Tensei
    window.lab.spells.press();
    window.lab.step(1 / 60, 90); // past SUPER_HOLD (0.55s) -> aloft takes over
    const duringAloftFlying = window.lab.flying;
    const duringAloftVal = window.lab.walker.aloft;
    window.lab.spells.release();
    window.lab.step(1 / 60, 260);
    return {
      wasFlying,
      duringAloftFlying,
      duringAloftVal: duringAloftVal != null ? +duringAloftVal.toFixed(2) : null,
      endFlying: window.lab.flying,
      endAloft: window.lab.walker.aloft,
      endGrounded: window.lab.walker.grounded,
    };
  });
  assert.equal(shinraAloft.wasFlying, true);
  assert.equal(shinraAloft.duringAloftFlying, false);
  assert(shinraAloft.duringAloftVal !== null, 'Expected Shinra to take over aloft');
  assert.equal(shinraAloft.endFlying, false);
  assert.equal(shinraAloft.endAloft, null);
  assert.equal(shinraAloft.endGrounded, true);

  // H. Deliberate Alt descend into ground -> auto-lands cleanly
  const altAutoLand = await page.evaluate(() => {
    window.lab.setFlight(true);
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space', bubbles: true }));
    window.lab.step(1 / 60, 35);
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'Space', bubbles: true }));
    window.lab.step(1 / 60, 10);
    const highY = window.lab.walker.feet.y;
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'AltLeft', bubbles: true }));
    window.lab.step(1 / 60, 90);
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'AltLeft', bubbles: true }));
    window.lab.step(1 / 60, 5);
    return {
      highY: +highY.toFixed(2),
      landY: +window.lab.walker.feet.y.toFixed(2),
      flying: window.lab.flying,
      grounded: window.lab.walker.grounded,
    };
  });
  assert.equal(altAutoLand.flying, false);
  assert.equal(altAutoLand.grounded, true);

  // I. F toggle off mid-air -> falls; F mid-fall -> catches into hover
  const toggleAndCatch = await page.evaluate(() => {
    window.lab.setFlight(true);
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space', bubbles: true }));
    window.lab.step(1 / 60, 80);
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'Space', bubbles: true }));
    window.lab.step(1 / 60, 15);
    const peakY = window.lab.walker.feet.y;
    // Toggle off
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyF', bubbles: true }));
    window.lab.step(1 / 60, 2);
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyF', bubbles: true }));
    window.lab.step(1 / 60, 35);
    const fallingVy = window.lab.walker.vel.y;
    const fallingFlag = window.lab.flying;
    // Catch mid-fall with F
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyF', bubbles: true }));
    window.lab.step(1 / 60, 2);
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyF', bubbles: true }));
    window.lab.step(1 / 60, 35);
    const caughtY = window.lab.walker.feet.y;
    const caughtVy = window.lab.walker.vel.y;
    return {
      peakY: +peakY.toFixed(2),
      fallingVy: +fallingVy.toFixed(2),
      fallingFlag,
      caughtFlying: window.lab.flying,
      caughtY: +caughtY.toFixed(2),
      caughtVy: +caughtVy.toFixed(4),
    };
  });
  assert.equal(toggleAndCatch.fallingFlag, false);
  assert(toggleAndCatch.fallingVy < -2.0, `Expected downward fall velocity, got ${toggleAndCatch.fallingVy}`);
  assert.equal(toggleAndCatch.caughtFlying, true);
  assert(Math.abs(toggleAndCatch.caughtVy) < 0.05, `Expected caught vy stabilized < 0.05, got ${toggleAndCatch.caughtVy}`);

  await page.close();

  // 2. First-person hover check & screenshot
  const pageFirst = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  pageFirst.on('pageerror', (e) => pageErrors.push('PAGE_FIRST ' + e.message));
  pageFirst.on('console', (m) => {
    if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) consoleErrors.push(m.text());
  });
  await pageFirst.goto(`${baseUrl}/?sandbox&first&capture&quality=high`, { waitUntil: 'load' });
  await pageFirst.waitForFunction(() => window.lab?.ready && window.lab.walker && window.lab.step, null, { timeout: 90000 });
  const firstHover = await pageFirst.evaluate(() => {
    window.lab.begin?.();
    window.lab.teleport(38, 22, 58, 38);
    window.lab.step(1 / 60, 10);
    window.lab.setFlight(true);
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space', bubbles: true }));
    window.lab.step(1 / 60, 75);
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'Space', bubbles: true }));
    window.lab.step(1 / 60, 20);
    return {
      flying: window.lab.flying,
      third: window.lab.third,
      y: +window.lab.walker.feet.y.toFixed(2),
      camY: +window.lab.camera.position.y.toFixed(2),
    };
  });
  assert.equal(firstHover.flying, true);
  assert.equal(firstHover.third, false);
  await pageFirst.screenshot({ path: join(outDir, 'hover-first.jpg'), type: 'jpeg', quality: 90 });
  await pageFirst.close();

  assert.equal(pageErrors.length, 0, `Unexpected pageErrors: ${pageErrors.join('; ')}`);
  assert.equal(consoleErrors.length, 0, `Unexpected consoleErrors: ${consoleErrors.join('; ')}`);

  const report = {
    ok: true,
    takeoff,
    ascendHover,
    cruiseAndBoost,
    flyDash,
    spellAndReset,
    tourLanding,
    shinraAloft,
    altAutoLand,
    toggleAndCatch,
    firstHover,
    pageErrors,
    consoleErrors,
  };
  await writeFile(join(outDir, 'result.json'), JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
} finally {
  await browser.close();
  server.close();
}
