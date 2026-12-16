// Hollow Purple acceptance probe: charge, merge, crosshair flight, real path
// erasure, ground cuts, terminal burst, both views, cancellation and cleanup.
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
await new Promise((done) => server.listen(0, '127.0.0.1', done));

const browser = await chromium.launch({
  executablePath: process.env.CHROME || 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  headless: true,
  args: ['--mute-audio', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--enable-gpu'],
});
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const pageErrors = [];
page.on('pageerror', (error) => pageErrors.push('PAGE ' + error.message));
page.on('console', (message) => {
  const text = message.text();
  if ((message.type() === 'error' || /shader|webgl|three|nan|infinity/i.test(text))
    && !/Failed to load resource/.test(text)) {
    pageErrors.push(message.type().toUpperCase() + ' ' + text.slice(0, 500));
  }
});

const step = (frames) => page.evaluate((count) => window.lab.step(1 / 60, count), frames);
const down = () => page.evaluate(() => {
  const dom = window.lab.renderer.domElement;
  dom.dispatchEvent(new MouseEvent('mousedown', { button: 0, bubbles: true }));
});
const up = () => page.evaluate(() => {
  window.dispatchEvent(new MouseEvent('mouseup', { button: 0, bubbles: true }));
});
const pick = (key) => page.evaluate((wanted) => {
  const keys = window.lab.spells.keys();
  const index = keys.indexOf(wanted);
  if (index < 0) throw new Error(`missing spell ${wanted}`);
  window.lab.spells.select(index);
  return index;
}, key);
const state = () => page.evaluate(() => {
  const { history: _history, path: _path, ...purple } = window.lab.spells.__purple;
  return {
    purple,
    cast: { ...window.lab.spells.cast },
    selected: window.lab.spells.keys()[window.lab.spells.selected],
    hand: window.lab.staff?.handsDebug?.right?.pose,
    third: window.lab.third,
    ruin: {
      broken: window.lab.ruin?.broken ?? null,
      fallen: window.lab.ruin?.fallen ?? null,
    },
    audio: window.lab.audio?.() ?? null,
    frameErrors: window.lab.errors.slice(-8),
  };
});
const waitPhase = (wanted, limit = 220) => page.evaluate(({ phase, max }) => {
  let frames = 0;
  while (frames < max) {
    window.lab.step(1 / 60, 1);
    frames++;
    if (window.lab.spells.__purple.phase === phase) break;
  }
  return { frames, phase: window.lab.spells.__purple.phase };
}, { phase: wanted, max: limit });
const shot = (name) => page.screenshot({ path: `_verify_purple_${name}.png` });
const settle = () => page.evaluate(() => {
  window.lab.spells.reset();
  window.lab.walker.pitch = 0;
  window.lab.step(1 / 60, 36);
});

try {
  await page.goto(`http://127.0.0.1:${server.address().port}/?sandbox&capture`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.lab?.ready && window.lab.spells && window.lab.step, null, { timeout: 60000 });
  await page.evaluate(() => {
    window.lab.begin?.();
    window.lab.step(1 / 60, 90);
    const dom = window.lab.renderer.domElement;
    Object.defineProperty(document, 'pointerLockElement', { get: () => dom, configurable: true });
  });

  const layout = await page.evaluate(() => {
    const feet = window.lab.walker.feet;
    const pieces = window.lab.ruin.structure.pieces;
    const eligible = pieces
      .map((piece, index) => ({ piece, index }))
      .filter(({ piece }) => ['cladding', 'stone', 'tile', 'joist', 'post'].includes(piece.role) && !piece.manual)
      .map(({ piece, index }) => ({
        index,
        role: piece.role,
        x: piece.pos[0],
        y: piece.pos[2],
        z: -piece.pos[1],
      }))
      .filter((piece) => piece.y > 0.75);
    const ranked = eligible
      .map((piece) => ({
        ...piece,
        fromPlayer: Math.hypot(piece.x - feet.x, piece.z - feet.z),
      }))
      .filter((piece) => piece.fromPlayer > 24 && piece.fromPlayer < 70)
      .sort((a, b) => a.fromPlayer - b.fromPlayer);
    const first = ranked.find((piece) => piece.role === 'cladding') ?? ranked[0];
    const second = ranked.find((piece) => Math.hypot(piece.x - first.x, piece.z - first.z) > 28)
      ?? ranked.at(-1)
      ?? first;
    return {
      total: pieces.length,
      eligible: eligible.length,
      first,
      second,
      player: { x: feet.x, y: feet.y, z: feet.z },
    };
  });
  if (!layout.first || !layout.second) throw new Error('no suitable ruin target found');

  const lookAt = (target, gap = 34) => page.evaluate(({ point, distance }) => {
    const x = point.x - distance;
    const z = point.z;
    const ground = window.lab.ground(x, z);
    window.lab.teleport(x, z, point.x, point.z);
    const eyeY = ground + 1.66;
    const horizontal = Math.hypot(point.x - x, point.z - z);
    window.lab.walker.pitch = -Math.atan2(point.y - eyeY, Math.max(0.01, horizontal));
    window.lab.step(1 / 60, 3);
  }, { point: target, distance: gap });

  await lookAt(layout.first);
  await pick('purple');
  await page.evaluate(() => {
    window.lab.third = false;
    window.lab.step(1 / 60, 6);
  });
  const beforeFirst = await state();
  await down();
  await step(34);
  const firstSplit = await state();
  await shot('first_split');
  await step(74);
  const firstCharge = await state();
  await shot('first_charge');

  await up();
  await step(4);
  const firstFlight = await state();
  const firstDirection = await page.evaluate(() => {
    const purple = window.lab.spells.__purple;
    const cameraDirection = new window.lab.THREE.Vector3();
    window.lab.camera.getWorldDirection(cameraDirection);
    const flight = new window.lab.THREE.Vector3(
      purple.target[0] - purple.centre[0],
      purple.target[1] - purple.centre[1],
      purple.target[2] - purple.centre[2],
    ).normalize();
    return +flight.dot(cameraDirection).toFixed(4);
  });
  await shot('first_flight');

  // Let the core cross the first building before the terminal pass begins.
  // This catches a regression that only looks continuous in the final log.
  await step(10);
  const firstPenetration = await state();
  await shot('first_penetration');

  const firstImpactWait = await waitPhase('impact', 100);
  await step(3);
  const firstImpact = await state();
  await shot('first_impact');
  const firstEndWait = await waitPhase('idle', 220);
  const firstClean = await state();
  await shot('first_end');

  await settle();
  await lookAt(layout.second, 38);
  await page.evaluate(() => {
    window.lab.third = true;
    window.lab.step(1 / 60, 10);
  });
  await down();
  await step(34);
  const thirdSplit = await state();
  await shot('third_split');
  await step(76);
  const thirdCharge = await state();
  await shot('third_charge');
  await up();
  const thirdImpactWait = await waitPhase('impact', 110);
  await step(3);
  const thirdImpact = await state();
  await shot('third_impact');
  const thirdEndWait = await waitPhase('idle', 220);
  const thirdClean = await state();

  await settle();
  await page.evaluate(() => {
    window.lab.third = false;
    window.lab.step(1 / 60, 5);
  });
  await down();
  await step(28);
  const viewFirst = await state();
  await page.evaluate(() => {
    window.lab.third = true;
    window.lab.step(1 / 60, 8);
  });
  const viewThird = await state();
  await page.evaluate(() => {
    window.lab.third = false;
    window.lab.step(1 / 60, 8);
  });
  const viewBack = await state();
  await up();
  await waitPhase('idle', 140);

  await settle();
  await down();
  await step(34);
  await pick('blue');
  await step(24);
  const switchedAway = await state();

  await settle();
  await pick('purple');
  await down();
  await step(112);
  await up();
  await waitPhase('impact', 100);
  await waitPhase('idle', 220);
  const afterCooldown = await state();
  await down();
  await step(8);
  const cooldownBlocked = await state();
  await up();
  await step(170);

  await down();
  await step(22);
  await page.evaluate(() => {
    window.lab.spells.reset();
    window.lab.step(1 / 60, 36);
  });
  const reset = await state();

  const count = (history, what) => history.filter((event) => event.what === what).length;
  const cueCounts = await page.evaluate(() => window.lab.spells.__purple.cues ?? {});
  const checks = {
    fullyCharged: firstCharge.purple.phase === 'charge'
      && firstCharge.purple.charge > 0.99
      && firstCharge.purple.merge > 0.99
      && firstCharge.purple.source === 'first-palm-pair'
      && firstCharge.purple.visible
      && firstCharge.purple.lens
      && firstCharge.cast.gesture === 'purple'
      && firstCharge.cast.holding,
    splitColorsVisible: firstSplit.purple.phase === 'charge'
      && firstSplit.purple.charge > 0.28
      && firstSplit.purple.merge < 0.01
      && firstSplit.purple.visible
      && !firstSplit.purple.lens,
    followsCrosshair: firstFlight.purple.phase === 'flight'
      && firstFlight.purple.fired > beforeFirst.purple.fired
      && firstFlight.purple.distance > 1
      && firstFlight.purple.maxDistance >= 7.5
      && firstDirection > 0.98,
    penetrationChain: firstPenetration.purple.phase === 'flight'
      && firstPenetration.purple.pathHits.some((hit) => hit.building)
      && firstImpact.purple.maxDistance >= 81.5
      && new Set(
        firstImpact.purple.pathHits
          .filter((hit) => hit.building)
          .map((hit) => Math.round(hit.distance * 2) / 2),
      ).size >= 3,
    realPathDamage: (firstImpact.purple.buildingHits > 0
        || firstImpact.purple.erased > 0
        || firstImpact.purple.groundCuts > 0)
      && firstImpact.purple.lastImpact?.charge > 0.99,
    terminalBurst: firstImpact.purple.phase === 'impact'
      && firstImpact.purple.impacted > 0
      && firstImpact.purple.lastImpact?.radius >= 13
      && firstImpact.ruin.broken >= beforeFirst.ruin.broken
      && firstImpact.ruin.fallen >= beforeFirst.ruin.fallen,
    firstCleanup: firstEndWait.frames < 220
      && firstClean.purple.phase === 'idle'
      && !firstClean.purple.visible
      && !firstClean.purple.lens
      && firstClean.purple.charge === 0
      && firstClean.purple.merge === 0,
    thirdCharge: thirdCharge.purple.phase === 'charge'
      && thirdCharge.purple.charge > 0.99
      && thirdCharge.purple.merge > 0.99
      && thirdCharge.purple.third
      && thirdCharge.purple.source === 'third-palm-pair'
      && thirdCharge.third,
    thirdImpact: thirdImpact.purple.phase === 'impact'
      && thirdImpact.purple.impacted > 0
      && thirdImpact.purple.lastImpact?.charge > 0.99,
    thirdCleanup: thirdEndWait.frames < 220
      && thirdClean.purple.phase === 'idle'
      && !thirdClean.purple.visible
      && !thirdClean.purple.lens,
    liveViewSwitch: viewFirst.purple.source === 'first-palm-pair'
      && !viewFirst.purple.third
      && viewThird.purple.source === 'third-palm-pair'
      && viewThird.purple.third
      && viewBack.purple.source === 'first-palm-pair'
      && !viewBack.purple.third,
    switchCancels: switchedAway.purple.phase === 'idle'
      && !switchedAway.purple.visible
      && !switchedAway.purple.lens
      && switchedAway.selected === 'blue',
    cooldownBlocksRepeat: afterCooldown.purple.phase === 'idle'
      && afterCooldown.purple.cooldown > 0
      && cooldownBlocked.purple.phase === 'idle',
    resetClean: reset.purple.phase === 'idle'
      && !reset.purple.visible
      && !reset.purple.lens
      && reset.cast.holding === false,
    cueChain: cueCounts.purpleChargeStart >= 5
      && cueCounts.purpleMerge >= 3
      && cueCounts.purpleRelease >= 4
      && cueCounts.purpleFlight >= 4
      && cueCounts.purplePath > 0
      && cueCounts.purpleImpact >= 4
      && cueCounts.purpleCancel >= 1
      && cueCounts.purpleEnd >= 4,
    noFrameErrors: firstClean.frameErrors.length === 0
      && thirdClean.frameErrors.length === 0
      && reset.frameErrors.length === 0,
    noAudioFailures: !reset.audio
      || ((reset.audio.nanPre | 0) === 0
        && (reset.audio.nan | 0) === 0
        && (reset.audio.rebuilt | 0) === 0
        && reset.audio.hush >= 0.05),
  };

  console.log('layout', JSON.stringify(layout));
  console.log('first-charge', JSON.stringify(firstCharge));
  console.log('first-split', JSON.stringify(firstSplit));
  console.log('first-flight', JSON.stringify({ state: firstFlight, directionDot: firstDirection }));
  console.log('first-impact', JSON.stringify({ wait: firstImpactWait, state: firstImpact }));
  console.log('first-end', JSON.stringify({ wait: firstEndWait, state: firstClean }));
  console.log('third-charge', JSON.stringify(thirdCharge));
  console.log('third-split', JSON.stringify(thirdSplit));
  console.log('third-impact', JSON.stringify({ wait: thirdImpactWait, state: thirdImpact }));
  console.log('third-end', JSON.stringify({ wait: thirdEndWait, state: thirdClean }));
  console.log('view-switch', JSON.stringify({ viewFirst, viewThird, viewBack }));
  console.log('switch-cancel', JSON.stringify(switchedAway));
  console.log('cooldown', JSON.stringify({ afterCooldown, cooldownBlocked }));
  console.log('reset', JSON.stringify(reset));
  console.log('cue-counts', JSON.stringify(cueCounts));
  console.log('checks', JSON.stringify(checks));
  console.log('page-errors', JSON.stringify([...new Set(pageErrors)]));
  console.log('build', await page.evaluate(() => document.getElementById('ver')?.textContent));
  if (Object.values(checks).some((value) => !value) || pageErrors.length) process.exitCode = 1;
} finally {
  await browser.close();
  server.close();
}
