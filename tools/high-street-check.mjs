import { chromium } from 'playwright-core';
import fs from 'node:fs';
import assert from 'node:assert/strict';

const dir = 'AI_HANDOFF/evidence/market-lane/';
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
  const roads = await page.evaluate(() => {
    lab.step(1 / 60, 5);
    return [[-75,-15,-18,-15], [-73,-38,-21,-38], [-43,-38,-43,-15], [-18,-34,-18,-15],
      [-92,66,-42,66], [-85,50,-42,50], [-62,32,-62,66], [-69,32,-55,32],
      [30,18,105,18], [65,18,65,41], [89,18,89,41], [65,41,99,41]].map(([x,z,u,v]) => {
      const n = Math.hypot(u-x,v-z);
      const heights = Array.from({ length: n+1 }, (_,i) => lab.ground(x+(u-x)*i/n,z+(v-z)*i/n));
      return { x,z, dry: Math.min(...heights) > lab.world.water,
        maxRise: Math.max(...heights.slice(1).map((h,i) => Math.abs(h-heights[i]))) };
    });
  });
  assert(roads.every(r => r.dry));
  for (const [name,eye,target] of [
    ['market-day', [-30,5.8,48], [-21,2.6,47]],
    ['canopies', [-24,4,49], [-23.5,2.8,44]],
    ['wagon', [-27,3.6,54.8], [-23,2.45,51]],
    ['estate', [-17,13,-48], [-28,4,-68]],
    ['gate', [-28,0,-56], [-28,5,-71]],
    ['court', [-29,0,-62], [-27,5,-70]],
    ['square', [72, 13, 65], [60, 8, 87]],
    ['clock', [42, 14, 74], [51, 12, 88]],
    ['arcade', [55, 5.2, 78], [66, 5.2, 85]],
    ['passage', [59, 0, 84.5], [74, 0, 84.5]],
    ['facades', [43, 9, 67], [61, 5, 59]],
    ['roofline', [71, 24, 5], [58, 3, 30]],
    ['gallery', [-41, 7, -16], [-31, 5, -9]],
    ['south', [-48, 56, 13], [-46, 2, -28]],
    ['crossing', [-34, 8, 9], [-40, 3, -20]],
    ['south-road', [-39, 0, -15], [-69, 0, -15]],
    ['manor', [-43, 0, -31], [-52, 0, -52]],
    ['west', [-70, 59, 87], [-55, 1, 48]],
    ['west-lane', [-42, 0, 50], [-78, 0, 50]],
    ['west-bridge', [-34, 10, 8], [-55, 2, 36]],
    ['west-road', [-83, 0, 66], [-42, 0, 66]],
    ['district', [73, 71, -5], [65, 1, 34]],
    ['approach', [44, 0, 18], [86, 0, 18]],
    ['junction', [89, 0, 39], [89, 0, 16]],
  ]) {
    await page.evaluate(([a,b]) => {
      for (const p of [a,b]) if (!p[1]) p[1] = lab.ground(p[0],p[2]) + 1.75;
      lab.view(a,b);
      lab.step(1/60, 3);
    }, [eye,target]);
    await page.screenshot({path: dir + name + '.jpg', quality:92});
  }
  await page.evaluate(() => lab.view(null));

  const info = await page.evaluate(() => {
    lab.step(1 / 60, 45);
    for (let x = -41; x <= 85; x++) if (lab.ground(x,66) <= lab.world.water) throw Error("wet street "+x);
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
    ['street', [45, 9, 66], [22, 5, 66]],
    ['blocks', [12, 67, 99], [18, 0, 54]],
    ['overview', [0, 88, 138], [16, 6, 28]],
    ['bridge_west', [-34, 6.0, -5], [-34, 1.5, 7]],
    ['market_tavern', [-22, 11, 24], [-24, 3, 47]],
    ['east_hall', [42, 13, 18], [62, 5, 42]],
    ['outer_citadel', [94, 15, -10], [118, 5, 12]],
  ];
  for (const [name, eye, target] of shots) {
    await page.evaluate(([e, t]) => {
      if (e[2] === 66) { e[1] = lab.ground(e[0],66) + 1.8; t[1] = lab.ground(t[0],66) + 1.8; }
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
    lab.view([-30,5.8,48],[-21,2.6,47]);
    lab.step(1/60,3);
    if (lab.ruin && lab.air.uniforms.uStreetLights.value.some(v => v.w < 0.9)) throw Error('street lamps off');
  });
  await page.screenshot({path: dir+'market-night.jpg',quality:92});
  await page.evaluate(() => {
    lab.setNight(false, true);
    lab.view(null);
  });

  const southBlast = await page.evaluate(() => {
    if (!lab.ruin) return null;
    lab.ruin.reset();
    lab.step(1/60, 10);
    const before = lab.ruin.broken;
    lab.ruin.blast(new lab.THREE.Vector3(-34, lab.ground(-34,-32)+1, -32), 5, 4.5);
    lab.step(1/60, 20);
    return { before, after: lab.ruin.broken, errors: [...lab.errors] };
  });
  const landmarks = await page.evaluate(() => {
    const r = lab.ruin;
    if (!r) return [];
    return [[51,88,9],[67,84,2],[-28,-69,2],[-23,48,1]].map(([x,z,h]) => {
      const before = r.broken;
      const hit = r.blast(new lab.THREE.Vector3(x,lab.ground(x,z)+h,z),x===-23 ? 8 : 4,4);
      const cuts = r.broken-before;
      lab.step(1/60,3);
      return {x,z,hit,cuts};
    });
  });
  fs.writeFileSync(`${dir}report.json`, JSON.stringify({ info, roads, southBlast, landmarks, errors }, null, 2));
  for (const p of landmarks) assert(p.hit > 0 && p.cuts > 0);
  await page.evaluate(async () => {
    lab.view([-30,5.8,48],[-21,2.6,47]);
    for(let i=0;i<90;i++){lab.step(1/60); await new Promise(requestAnimationFrame);}
  });
  await page.screenshot({path:dir+'market-after.jpg',quality:92});
  if (southBlast) {
    assert(southBlast.after > southBlast.before);
    assert.equal(southBlast.errors.length, 0);
  }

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


