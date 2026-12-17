import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { guard } from './no-pointer-lock.mjs';
import { PADS } from '../src/structures.js';

const dir = 'AI_HANDOFF/evidence/north-valley/';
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
  report.map = await page.evaluate(pads => {
    lab.begin();
    lab.step(1 / 60, 12);
    const { ruin, ground, walker, world } = lab;
    const counts = {};
    for (const p of ruin.structure.pieces) if (!p.fixed && p.group.startsWith('north')) {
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
    const paths = [
      [[55.5, 81], [55.5, 89], [56, 106], [56, 129], [55, 138], [50, 146]],
      [[8, 106], [83, 106], [83, 123], [76, 129], [8, 129]],
      [[8, 129], [1, 124], [4, 112], [8, 106]],
      [[18, 106], [19, 116], [21, 123], [21, 129]],
      [[82, 78.5], [81, 93], [83, 106]],
      [[44, 82], [32, 106], [19, 116]],
    ];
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
      profile: [81, 106, 118, 129, 146].map(z => ground(z === 146 ? 50 : 56, z)) };
  }, PADS.filter(p => p.name.startsWith('north')));
  console.log(JSON.stringify(report.map));
  const shot = async (name, eye, target) => {
    await page.evaluate(([a, b]) => {
      lab.view(a, b);
      lab.step(1 / 60, 3);
    }, [eye, target]);
    await page.screenshot({ path: dir + name + '.jpg', quality: 91 });
  };
  await shot('overview', [16, 53, 69], [48, 5, 116]);
  await shot('gate', [56, 5.1, 97], [56, 11, 118]);
  await shot('lower', [28, 4.25, 106], [67, 7, 106]);
  await shot('upper', [82, 12, 128], [40, 7, 129]);
  await shot('summit', [50, 15.3, 146], [55, 5, 94]);
  await page.evaluate(() => lab.setNight(true, true));
  await shot('dusk', [70, 13, 96], [53, 10, 116]);
  report.damage = await page.evaluate(async () => {
    lab.setNight(false, true);
    const { ruin, ground, world } = lab, s = ruin.structure;
    const start = ground(56, 129);
    world.dig(56, 129, 3, 2);
    const dug = ground(56, 129);
    const blast = (x, z) => ruin.blast(new lab.THREE.Vector3(x, ground(x, z) + 2, z), 7, 4);
    blast(51.4, 118);
    blast(33, 112);
    for (let i = 0; i < 30; i++) {
      lab.step(1 / 30, 2);
      await ruin.world.device.queue.onSubmittedWorkDone();
    }
    const moved = {};
    s.pieces.forEach((p, i) => {
      if (p.fixed || !p.group.startsWith('north')) return;
      if (Math.hypot(...s.position(i).map((v, j) => v - p.pos[j])) > 0.25) moved[p.group] = (moved[p.group] || 0) + 1;
    });
    return { start, dug, broken: ruin.broken, moved };
  });
  await shot('blast', [39, 16, 93], [47, 7, 115]);
  report.reset = await page.evaluate(() => {
    lab.reset();
    lab.step(1 / 60, 5);
    return { height: lab.ground(56, 129), broken: lab.ruin.broken, errors: [...lab.errors] };
  });
  console.log(report.damage, report.reset, report.errors);
  assert.equal(report.map.edge, 168);
  assert.equal(Object.keys(report.map.counts).length, 19);
  assert.ok(report.map.footingError < 0.01);
  assert.equal(report.map.broken, 0);
  assert.equal(report.map.stops.at(-1).name, '北谷山门');
  assert.ok(report.map.walks.every(p => p.minDry > 0));
  assert.ok(report.damage.start - report.damage.dug > 1);
  assert.ok(report.damage.broken > 0 && report.damage.moved.northGate && report.damage.moved.northQuarter_6);
  assert.equal(report.reset.height, report.damage.start);
  assert.equal(report.reset.broken, 0);
  assert.deepEqual([...report.errors, ...report.reset.errors], []);
} finally {
  writeFileSync(dir + 'report.json', JSON.stringify(report, null, 2));
  await browser.close();
}
