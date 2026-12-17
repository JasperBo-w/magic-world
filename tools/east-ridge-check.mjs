import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { guard } from './no-pointer-lock.mjs';
import { PADS, LANES } from '../src/structures.js';

const dir = 'AI_HANDOFF/evidence/east-ridge/';
mkdirSync(dir, { recursive: true });
guard(chromium);
const browser = await chromium.launch({ channel: 'msedge', headless: true,
  args: ['--mute-audio', '--ignore-gpu-blocklist', '--use-angle=d3d11'] });
const report = { errors: [] };
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('pageerror', e => report.errors.push(e.message));
  page.on('console', m => {
    if (m.type() === 'error' && !m.text().includes('Failed to load resource')) report.errors.push(m.text());
  });
  await page.goto('http://127.0.0.1:5551/?sandbox&first&capture');
  await page.waitForFunction(() => window.lab?.ready, null, { timeout: 120000 });
  report.map = await page.evaluate(({ pads, paths }) => {
    lab.begin();
    lab.step(1 / 60, 12);
    const { ruin, ground, walker, world } = lab;
    const counts = {};
    for (const p of ruin.structure.pieces) if (!p.fixed && p.group.startsWith('ridge')) {
      counts[p.group] = (counts[p.group] || 0) + 1;
    }
    let footingError = 0;
    for (const { x, z, hx, hz } of pads) {
      for (const a of [-1, 1]) for (const b of [-1, 1]) {
        const y = ground(x + a * (hx - 0.3), z + b * (hz - 0.25));
        footingError = Math.max(footingError, Math.abs(y - ground(x, z)));
      }
    }
    const stops = lab.townStops().map(() => lab.tourTown());
    // Use the game's movement and building collision without rendering every step.
    const walks = paths.map(path => {
      walker.place(...path[0], 0);
      let maxRise = 0, length = 0, minDry = Infinity;
      for (const [x, z] of path.slice(1)) {
        const f = walker.feet;
        for (let i = 0; Math.hypot(x - f.x, z - f.z) > 0.22; i++) {
          if (i > 900) throw Error('Blocked at ' + JSON.stringify(f) + ' towards ' + [x, z]);
          walker.yaw = Math.atan2(x - f.x, z - f.z);
          const old = f.clone();
          walker.update(1 / 30, { look: { x: 0, y: 0 }, move: { x: 0, y: 1 }, sprint: true });
          const d = Math.hypot(f.x - old.x, f.z - old.z);
          length += d;
          minDry = Math.min(minDry, f.y - world.water);
          if (d > 0.01) maxRise = Math.max(maxRise, Math.abs(f.y - old.y) / d);
        }
      }
      return { path, length, minDry, maxRise };
    });
    return { build: document.querySelector('script[type=module][src*="index-"]').src,
      counts, footingError, stops, walks, broken: ruin.broken, edge: world.edge,
      profile: [[104,34],[115,46],[118,66],[118,83],[148,58]].map(([x,z]) => [x,z,ground(x,z)]) };
  }, { pads: PADS.filter(p => p.name.startsWith('ridge')),
    paths: LANES.filter(l => l.every(([x]) => x >= 83) && l.some(([x,z]) => x > 100 && z >= 46)) });
  console.log(JSON.stringify(report.map));
  const shot = async (name, eye, target) => {
    await page.evaluate(([a, b]) => {
      lab.view(a, b);
      lab.step(1 / 60, 3);
    }, [eye, target]);
    await page.screenshot({ path: dir + name + '.jpg', quality: 91 });
  };
  await shot('overview', [66, 47, 104], [118, 8, 62]);
  await shot('mill', [118, 10.8, 87], [118, 18, 66]);
  await shot('crest', [148, 19.4, 58], [110, 10, 66]);
  await shot('lane', [95, 7, 83], [123, 12, 82]);
  await page.evaluate(() => lab.setNight(true, true));
  await shot('night', [108, 15, 85], [118, 19, 66]);
  report.damage = await page.evaluate(async () => {
    lab.setNight(false, true);
    const { ruin, ground, world } = lab, s = ruin.structure;
    const start = ground(118, 78);
    world.dig(118, 78, 3, 2);
    const dug = ground(118, 78);
    const blast = (x, z) => ruin.blast(new lab.THREE.Vector3(x, ground(x, z) + 2, z), 7, 4);
    blast(118, 66);
    blast(106, 77);
    for (let i = 0; i < 30; i++) {
      lab.step(1 / 30, 2);
      await ruin.world.device.queue.onSubmittedWorkDone();
    }
    const moved = {};
    s.pieces.forEach((p, i) => {
      if (p.fixed || !p.group.startsWith('ridge')) return;
      if (Math.hypot(...s.position(i).map((v, j) => v - p.pos[j])) > 0.25) moved[p.group] = (moved[p.group] || 0) + 1;
    });
    return { start, dug, broken: ruin.broken, moved };
  });
  await shot('blast', [115, 23, 95], [113, 12, 69]);
  report.reset = await page.evaluate(() => {
    lab.reset();
    lab.step(1 / 60, 5);
    return { height: lab.ground(118, 78), broken: lab.ruin.broken, errors: [...lab.errors] };
  });
  console.log(report.damage, report.reset, report.errors);
  assert.equal(report.map.edge, 168);
  assert.equal(Object.keys(report.map.counts).length, 11);
  assert.ok(report.map.footingError < 0.01);
  assert.equal(report.map.broken, 0);
  assert.equal(report.map.stops[8].name, '东岭风车坡');
  assert.equal(report.map.walks.length, 6);
  assert.ok(report.map.profile[2][2] - report.map.profile[0][2] > 9);
  assert.ok(report.map.walks.every(p => p.minDry > 0));
  assert.ok(report.damage.start - report.damage.dug > 1);
  assert.ok(report.damage.broken > 0 && report.damage.moved.ridgeMill && report.damage.moved.ridgeHome_5);
  assert.equal(report.reset.height, report.damage.start);
  assert.equal(report.reset.broken, 0);
  assert.deepEqual([...report.errors, ...report.reset.errors], []);
} finally {
  writeFileSync(dir + 'report.json', JSON.stringify(report, null, 2));
  await browser.close();
}
