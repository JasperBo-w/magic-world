import { chromium } from 'playwright-core';
import fs from 'node:fs';
import assert from 'node:assert/strict';

const dir = 'AI_HANDOFF/evidence/town/';
fs.mkdirSync(dir, { recursive: true });

const browser = await chromium.launch({
  executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  args: ['--enable-unsafe-swiftshader', '--enable-unsafe-webgpu'],
});

try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error' && /shader|GL_INVALID|Error/i.test(m.text())) errors.push(m.text());
  });

  await page.goto('http://127.0.0.1:5551/?sandbox&capture&slow');
  await page.waitForFunction(() => window.lab?.ready, null, { timeout: 90000 });

  const info = await page.evaluate(() => {
    lab.step(1 / 60, 45);
    const hasRuin = Boolean(lab.ruin);
    const brokenInit = lab.ruin?.broken ?? 0;

    // Verify outer sites are reachable inside expanded EDGE = 168
    const probes = [
      ['citadel', 118, 12],
      ['outpostW', -120, -12],
      ['villageN', 10, 124],
    ].map(([name, x, z]) => {
      lab.teleport(x, z, 0, 0);
      const d = Math.hypot(lab.player.feet.x - lab.world.home[0], lab.player.feet.z - lab.world.home[1]);
      const g = lab.ground(lab.player.feet.x, lab.player.feet.z);
      return { name, x: +lab.player.feet.x.toFixed(1), z: +lab.player.feet.z.toFixed(1), d: +d.toFixed(1), g: +g.toFixed(2), dry: g > lab.world.water };
    });

    // Cycle all quick-warp town stops and verify each lands on dry ground
    const townTours = lab.townStops().map(() => {
      const stop = lab.tourTown(1);
      const g = lab.ground(lab.player.feet.x, lab.player.feet.z);
      return { name: stop.name, x: +stop.x.toFixed(1), z: +stop.z.toFixed(1), g: +g.toFixed(2), dry: g > lab.world.water };
    });

    // Trigger real blast destruction on East Town Hall if WebGPU ruin is active
    const ruinHudBefore = document.querySelector('#ruin-tip b')?.textContent ?? null;
    let brokenAfter = brokenInit;
    if (lab.ruin) {
      const hy = lab.ground(56, 38) + 1.0;
      lab.ruin.blast(new lab.THREE.Vector3(56, hy, 38), 12, 4.5);
      lab.step(1 / 60, 20);
      brokenAfter = lab.ruin.broken;
    }
    const ruinHudAfter = document.querySelector('#ruin-tip b')?.textContent ?? null;

    return {
      edge: lab.world.edge,
      hasRuin,
      brokenInit,
      brokenAfter,
      ruinHudBefore,
      ruinHudAfter,
      probes,
      townTours,
      errors: [...lab.errors],
    };
  });

  console.log(JSON.stringify(info, null, 2));

  // Capture visual inspection screenshots across all districts & west bridge
  const shots = [
    ['overview', [0, 88, 138], [16, 6, 28]],
    ['bridge_west', [-34, 6.0, -5], [-34, 1.5, 7]],
    ['market_tavern', [-22, 11, 24], [-24, 3, 47]],
    ['east_hall', [42, 13, 18], [62, 5, 42]],
    ['outer_citadel', [94, 15, -10], [118, 5, 12]],
  ];
  for (const [name, eye, target] of shots) {
    await page.evaluate(([e, t]) => {
      lab.view(e, t);
      lab.step(1 / 60, 2);
    }, [eye, target]);
    await page.screenshot({ path: `${dir}${name}.jpg`, quality: 92 });
  }
  await page.evaluate(() => {
    lab.setNight(true, true);
    lab.view([-24, 24, -4], [6, 4, 40]);
    lab.step(1 / 60, 2);
  });
  await page.screenshot({ path: `${dir}night_town.jpg`, quality: 92 });
  await page.evaluate(() => {
    lab.setNight(false, true);
    lab.view(null);
  });

  fs.writeFileSync(`${dir}report.json`, JSON.stringify({ info, errors }, null, 2));

  assert.equal(info.edge, 168);
  assert.equal(info.errors.length, 0, `lab.errors: ${info.errors.join('; ')}`);
  assert.equal(errors.length, 0, `page errors: ${errors.join('; ')}`);
  assert(info.brokenInit <= 20, `spontaneous collapse too high: ${info.brokenInit}`);
  for (const p of info.probes) {
    assert(p.d > 118, `expected outer site ${p.name} beyond old 116m edge, got ${p.d}`);
    assert(p.dry, `expected outer site ${p.name} dry, got g=${p.g}`);
  }
  assert.equal(info.townTours.length, 10);
  assert.equal(info.townTours[9].name, '星泉广场');
  for (const t of info.townTours) {
    assert(t.dry, `expected town stop ${t.name} dry, got g=${t.g}`);
  }
  if (info.hasRuin) {
    assert(info.brokenAfter > info.brokenInit, `expected town hall blast destruction, ${info.brokenInit} -> ${info.brokenAfter}`);
    assert.equal(info.ruinHudBefore, '0');
    assert.equal(info.ruinHudAfter, info.brokenAfter.toLocaleString());
  }
} finally {
  await browser.close();
}
