// C3-C implementation probe. The current build is compared with the pre-C3-C backup build.
import { chromium } from 'playwright-core';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { readFile, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join, normalize, resolve } from 'node:path';

const baselineRoot = process.env.C3C_BASELINE_DIST || String.raw`D:\Codex++\backups\small-magic-c3c-pre-20261204-111751\dist`;
const currentUrl = process.env.C3C_URL || 'http://127.0.0.1:5550/?sandbox&capture&quality=high';
const defaultUrl = process.env.C3C_DEFAULT_URL || 'http://127.0.0.1:5550/?sandbox&capture';
const baselinePerfPath = process.env.C3C_BASELINE_PERF || '_c3c_perf_baseline.json';
const currentPerfPath = process.env.C3C_CURRENT_PERF || '_c3c_perf_after.json';
const chrome = process.env.CHROME || String.raw`C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe`;
const types = {
  '.webp': 'image/webp',
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.json': 'application/json',
  '.ogg': 'audio/ogg',
  '.wasm': 'application/wasm',
};

const connector = [[40, -66], [38, -69], [35, -72]];
const trail = [[35, -72], [32, -76], [29, -79]];
const route = [...connector.slice(0, -1), ...trail];
const clearing = [24, -80, 6.5, 4.4, 55 * Math.PI / 180];
const c1Trail = [[28, -50], [34, -59], [40, -66], [46, -73], [52, -79], [57, -84]];
const c1Clearing = [56, -83, 13.1, 9.8, -0.44];
const c3Trail = [[57, 12], [70, 18], [84, 24], [96, 29]];
const c3Clearing = [94, 31];
const c3bTrail = [[-26, 32.5], [-38, 33.5], [-50, 34.5], [-62, 35.5], [-72, 36.2], [-80, 36.8]];
const c3bConnector = [[-18, 31.4], [-22, 32], [-26, 32.5]];
const c3bClearing = [-83, 40, 6.5, 4.4, -Math.PI / 4];
const way = [[0, 36], [-1, 26], [-3, 16], [-1.5, 8], [0, 4.5], [1.5, -2], [0.5, -12], [3, -22], [5, -30]];
const stream = [[-70, 12], [-34, 7], [-14, 2.5], [0, 4.5], [10, 3.5], [19, 5], [34, 1], [60, -8], [90, -15]];
const pond = [19, 5, 7.5];
const lanes = [
  [[-0.8, 31], [-5, 32.6], [-10.6, 33.1]],
  [[-10.6, 33.3], [-17, 31.4], [-21.6, 28], [-22, 20.6]],
  [[-0.7, 29], [8, 30], [16, 27], [22.5, 23.6]],
  [[0, 36], [8, 40], [17.6, 42]],
];
const pads = [
  [-22, 19.9, 6.4, 7.4],
  [-10, 30.3, 9.5, 7.3],
  [22.5, 20.9, 3.6, 4.2],
  [27, 42, 10.6, 5.6],
];
const yards = [[-16, 32.7, -8, 35.3], [-26.4, 20.5, -17.6, 25.4], [20.6, 22.6, 24.4, 24.4]];
const gardens = [[-7.5, 34.0, -2.6, 36.9]];

function serve(root) {
  const server = createServer((req, res) => {
    let file = normalize(join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname)));
    if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
    if (!file.startsWith(root) || !existsSync(file)) return void res.writeHead(404).end();
    res.writeHead(200, {
      'Content-Type': types[extname(file)] ?? 'application/octet-stream',
      'Cache-Control': 'no-store',
    });
    createReadStream(file).pipe(res);
  });
  return new Promise((done) => server.listen(0, '127.0.0.1', () => done(server)));
}

function openPage(browser, errors) {
  return browser.newPage({ viewport: { width: 1440, height: 900 } }).then((page) => {
    page.on('pageerror', (error) => errors.push(`PAGE ${error.message}`));
    page.on('console', (message) => {
      const text = message.text();
      if (message.type() === 'error' && !/Failed to load resource/i.test(text)) {
        errors.push(`CONSOLE ${text.slice(0, 500)}`);
      }
    });
    return page;
  });
}

async function load(page, url) {
  const started = Date.now();
  await page.goto(url, { waitUntil: 'load' });
  await page.waitForFunction(() => window.lab?.ready, null, { timeout: 60000 });
  const wallMs = Date.now() - started;
  const timings = await page.evaluate(() => ({ ...window.lab.timings }));
  return { wallMs, timings };
}

function distanceToSegment(x, z, a, b) {
  const dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz;
  const t = l2 ? Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l2)) : 0;
  return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t);
}

function distanceToLine(x, z, line) {
  let best = Infinity;
  for (let i = 0; i < line.length - 1; i++) best = Math.min(best, distanceToSegment(x, z, line[i], line[i + 1]));
  return best;
}

function linePoints(line, step = 0.5) {
  const points = [];
  for (let i = 0; i < line.length - 1; i++) {
    const [x0, z0] = line[i], [x1, z1] = line[i + 1];
    const length = Math.hypot(x1 - x0, z1 - z0), count = Math.ceil(length / step);
    for (let k = i === 0 ? 0 : 1; k <= count; k++) {
      const t = k / count;
      points.push([x0 + (x1 - x0) * t, z0 + (z1 - z0) * t]);
    }
  }
  return points;
}

function offsetLinePoints(line, offsets, step = 0.7) {
  const points = linePoints(line, step);
  const out = [];
  for (let i = 0; i < line.length - 1; i++) {
    const [x0, z0] = line[i], [x1, z1] = line[i + 1];
    const len = Math.hypot(x1 - x0, z1 - z0), nx = -(z1 - z0) / len, nz = (x1 - x0) / len;
    for (const [x, z] of points) {
      if (distanceToSegment(x, z, line[i], line[i + 1]) > 1e-6) continue;
      out.push([x, z]);
      for (const offset of offsets) out.push([x + nx * offset, z + nz * offset]);
    }
  }
  return out;
}

function ellipsePoint([cx, cz, rx, rz, turn], u, v) {
  const ca = Math.cos(turn), sa = Math.sin(turn);
  return [cx + ca * u * rx - sa * v * rz, cz + sa * u * rx + ca * v * rz];
}

function ellipseNorm(x, z, [cx, cz, rx, rz, turn]) {
  const ca = Math.cos(turn), sa = Math.sin(turn), dx = x - cx, dz = z - cz;
  return Math.hypot((ca * dx - sa * dz) / rx, (sa * dx + ca * dz) / rz);
}

function rectPoints([cx, cz, hx, hz], step = 1) {
  const points = [];
  for (let z = cz - hz; z <= cz + hz + 1e-9; z += step) {
    for (let x = cx - hx; x <= cx + hx + 1e-9; x += step) points.push([x, z]);
  }
  return points;
}

const routePoints = linePoints(route);
const connectorPoints = linePoints(connector);
const trailPoints = linePoints(trail);
// The shared endpoint belongs to the new trail and is deliberately strong there.
// Measure the connector's weak-wear claim outside that intersection shoulder.
const connectorInnerPoints = connectorPoints.filter(([x, z]) =>
  Math.hypot(x - trail[0][0], z - trail[0][1]) > 2.6);
const clearingPoints = [];
const clearingCorePoints = [];
for (let j = -4; j <= 4; j++) {
  for (let i = -4; i <= 4; i++) {
    const u = i / 4, v = j / 4;
    if (u * u + v * v <= 1.0001) clearingPoints.push(ellipsePoint(clearing, u, v));
  }
}
for (let z = -0.34; z <= 0.34; z += 0.045) {
  for (let x = -0.34; x <= 0.34; x += 0.045) {
    if (Math.hypot(x, z) <= 0.34 + 1e-9) clearingCorePoints.push(ellipsePoint(clearing, x, z));
  }
}

const padPoints = pads.flatMap((pad) => rectPoints(pad, 1));
const yardPoints = yards.flatMap((yard) => {
  const [x0, z0, x1, z1] = yard;
  return rectPoints([(x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) / 2, (z1 - z0) / 2], 0.8);
});
const gardenPoints = gardens.flatMap((garden) => {
  const [x0, z0, x1, z1] = garden;
  return rectPoints([(x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) / 2, (z1 - z0) / 2], 0.5);
});
const lanePoints = lanes.flatMap((line) => offsetLinePoints(line, [0, -1, 1], 0.7));
const wayPoints = offsetLinePoints(way, [0, -2.5, -1.2, 1.2, 2.5], 0.8);
const streamPoints = offsetLinePoints(stream, [0, -3.5, -1.8, 1.8, 3.5], 1);
const pondPoints = [];
for (let r = 0; r <= pond[2] + 2.5; r += 0.7) {
  const count = r === 0 ? 1 : Math.max(12, Math.ceil((Math.PI * 2 * r) / 1.2));
  for (let i = 0; i < count; i++) {
    const angle = i / count * Math.PI * 2;
    pondPoints.push([pond[0] + Math.cos(angle) * r, pond[1] + Math.sin(angle) * r]);
  }
}
const c1Points = [
  ...offsetLinePoints(c1Trail, [0, -1, 1], 0.7),
  ...[-12, -9, -6, -3, 0, 3, 6, 9, 12].flatMap((dx) =>
    [-9, -6, -3, 0, 3, 6, 9].map((dz) => [c1Clearing[0] + dx, c1Clearing[1] + dz])),
];
const c3aPoints = [
  ...offsetLinePoints(c3Trail, [0, -1, 1], 0.7),
  ...[-6, -3, 0, 3, 6].flatMap((dx) => [-4.4, -2.2, 0, 2.2, 4.4].map((dz) => [c3Clearing[0] + dx, c3Clearing[1] + dz])),
];
const c3bPoints = [
  ...offsetLinePoints(c3bTrail, [0, -1, 1], 0.7),
  ...offsetLinePoints(c3bConnector, [0, -0.8, 0.8], 0.7),
  ...Array.from({ length: 85 }, (_, index) => {
    const u = -0.9 + (index % 9) * 0.225;
    const v = -0.9 + Math.floor(index / 9) * 0.225;
    return ellipsePoint(c3bClearing, u, v);
  }).filter(([x, z]) => ellipseNorm(x, z, c3bClearing) <= 1.1),
];
const tree38Points = [
  [-79, 30],
  ...Array.from({ length: 16 }, (_, i) => {
    const a = (i / 16) * Math.PI * 2;
    return [-79 + Math.cos(a) * 2.7, 30 + Math.sin(a) * 2.7];
  }),
];
const centralPoints = [];
for (let z = -50; z <= 65; z += 9) {
  for (let x = -45; x <= 45; x += 9) {
    const outside = distanceToLine(x, z, route) > 16 &&
      distanceToLine(x, z, connector) > 12 &&
      Math.hypot(x - clearing[0], z - clearing[1]) > 16;
    if (outside) centralPoints.push([x, z]);
  }
}
const unaffectedPoints = [];
for (let z = -100; z <= 100; z += 10) {
  for (let x = -100; x <= 100; x += 10) {
    const radial = Math.hypot(x, z + 4);
    const outside = distanceToLine(x, z, route) > 18 &&
      distanceToLine(x, z, connector) > 9 &&
      Math.hypot(x - clearing[0], z - clearing[1]) > 13;
    if (radial <= 112 && outside) unaffectedPoints.push([x, z]);
  }
}

const c3cGridPoints = [];
for (let z = -96; z <= -58; z += 1) {
  for (let x = 14; x <= 50; x += 1) {
    if (distanceToLine(x, z, route) <= 10 || distanceToLine(x, z, connector) <= 6 || ellipseNorm(x, z, clearing) <= 2.1) {
      c3cGridPoints.push([x, z]);
    }
  }
}

const protectedPoints = [
  ...padPoints,
  ...yardPoints,
  ...gardenPoints,
  ...lanePoints,
  ...wayPoints,
  ...streamPoints,
  ...pondPoints,
  ...c1Points,
  ...c3aPoints,
  ...c3bPoints,
];
const samplePoints = [...new Map([
  ...routePoints,
  ...connectorPoints,
  ...trailPoints,
  ...clearingPoints,
  ...clearingCorePoints,
  ...protectedPoints,
  ...tree38Points,
  ...centralPoints,
  ...unaffectedPoints,
  ...c3cGridPoints,
].map((point) => [point.join(','), point])).values()];

const gameState = (page) => page.evaluate(() => {
  const lab = window.lab;
  const world = lab.world;
  const seeds = [], shadows = [], largeReceivers = [];
  lab.scene.traverse((object) => {
    if (object.geometry?.getAttribute?.('seed') && object.geometry.instanceCount) seeds.push(object.geometry.instanceCount);
    if (object.isDirectionalLight) {
      shadows.push({
        cast: object.castShadow,
        map: [object.shadow.mapSize.x, object.shadow.mapSize.y],
        camera: {
          left: object.shadow.camera.left,
          right: object.shadow.camera.right,
          top: object.shadow.camera.top,
          bottom: object.shadow.camera.bottom,
          near: object.shadow.camera.near,
          far: object.shadow.camera.far,
        },
      });
    }
    if (object.isMesh && object.receiveShadow && (object.geometry?.attributes?.position?.count ?? 0) >= 200000) {
      largeReceivers.push({
        vertices: object.geometry.attributes.position.count,
        cast: object.castShadow,
      });
    }
  });
  return {
    build: document.querySelector('#ver')?.textContent ?? '',
    quality: document.body.dataset.quality ?? '',
    map: { ...lab.air.uniforms.uMap.value },
    heightShape: [lab.air.uniforms.tHeight.value.image.width, lab.air.uniforms.tHeight.value.image.height],
    kindShape: [lab.air.uniforms.tKind.value.image.width, lab.air.uniforms.tKind.value.image.height],
    state: { size: world.state.N, cell: world.state.cell },
    edge: world.edge,
    home: [...world.home],
    seeds: seeds.sort((a, b) => a - b),
    trees: {
      IDs: world.trees.filter(Boolean).map((tree) => tree.id),
      signature: world.trees.filter(Boolean).map((tree) => ({
        id: tree.id,
        kind: tree.kind ?? 'bush',
        x: tree.x,
        z: tree.z,
        parts: tree.parts?.length ?? 0,
      })),
      parts: world.parts.length,
      colliders: world.colliders.length,
    },
    spells: lab.spells.keys(),
    tiles: lab.ruin?.tiles ? [...lab.ruin.tiles] : null,
    shadows,
    largeReceivers,
    render: {
      calls: lab.renderer.info.render.calls,
      triangles: lab.renderer.info.render.triangles,
      points: lab.renderer.info.render.points,
      geometries: lab.renderer.info.memory.geometries,
      textures: lab.renderer.info.memory.textures,
    },
    errors: [...lab.errors],
  };
});

const sampleAtlas = (page, points) => page.evaluate((samplePoints) => {
  const lab = window.lab;
  const world = lab.world;
  const half = lab.THREE.DataUtils.fromHalfFloat;
  const height = lab.air.uniforms.tHeight.value.image.data;
  const kind = lab.air.uniforms.tKind.value.image.data;
  return samplePoints.map(([x, z]) => {
    const i = Math.floor((x + 128) / 0.5);
    const j = Math.floor((z + 128) / 0.5);
    const cellX = -128 + (i + 0.5) * 0.5;
    const cellZ = -128 + (j + 0.5) * 0.5;
    const k = (j * 512 + i) * 4;
    return {
      x,
      z,
      cellX,
      cellZ,
      ground: world.ground(x, z),
      walk: world.walk(x, z, world.ground(x, z)),
      textureHeight: half(height[k]),
      groundCell: world.ground(cellX, cellZ),
      dug: half(height[k + 1]),
      bare: half(height[k + 2]),
      path: world.pathAt(cellX, cellZ),
      grass: world.grassAt(cellX, cellZ),
      flower: kind[k + 2] / 255,
      tiles: [...lab.ruin.tiles],
    };
  });
}, points);

const terrainScan = (page) => page.evaluate(({ route, connector, clearing }) => {
  const world = window.lab.world;
  const distanceToSegment = (x, z, a, b) => {
    const dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz;
    const t = l2 ? Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l2)) : 0;
    return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t);
  };
  const distanceToLine = (x, z, line) => {
    let best = Infinity;
    for (let i = 0; i < line.length - 1; i++) best = Math.min(best, distanceToSegment(x, z, line[i], line[i + 1]));
    return best;
  };
  const ellipseNorm = (x, z) => {
    const [cx, cz, rx, rz, turn] = clearing;
    const ca = Math.cos(turn), sa = Math.sin(turn), dx = x - cx, dz = z - cz;
    return Math.hypot((ca * dx - sa * dz) / rx, (sa * dx + ca * dz) / rz);
  };
  const percentile = (values, p) => {
    const sorted = values.slice().sort((a, b) => a - b);
    return sorted[Math.min(sorted.length - 1, Math.floor((sorted.length - 1) * p))];
  };
  const centralSlope = (x, z, d = 0.25) => {
    const gx = (world.ground(x + d, z) - world.ground(x - d, z)) / (2 * d);
    const gz = (world.ground(x, z + d) - world.ground(x, z - d)) / (2 * d);
    return Math.hypot(gx, gz);
  };
  const coreSlopes = [];
  const [cx, cz, rx, rz, turn] = clearing;
  const ca = Math.cos(turn), sa = Math.sin(turn);
  for (let v = -0.34; v <= 0.34 + 1e-9; v += 0.04) {
    for (let u = -0.34; u <= 0.34 + 1e-9; u += 0.04) {
      if (Math.hypot(u, v) > 0.34 + 1e-9) continue;
      const px = u * rx, pz = v * rz;
      const x = cx + ca * px - sa * pz, z = cz + sa * px + ca * pz;
      coreSlopes.push(centralSlope(x, z));
    }
  }
  let finite = true, maxStep = 0, maxSlope = 0, maxStepAt = null, maxSlopeAt = null;
  const d = 0.5;
  for (let z = -96; z <= -58; z += d) {
    for (let x = 14; x <= 50; x += d) {
      if (distanceToLine(x, z, route) > 9 && distanceToLine(x, z, connector) > 6 && ellipseNorm(x, z) > 2.0) continue;
      const h = world.ground(x, z), hx = world.ground(x + d, z), hz = world.ground(x, z + d);
      if (![h, hx, hz].every(Number.isFinite)) finite = false;
      const step = Math.max(Math.abs(hx - h), Math.abs(hz - h));
      if (step > maxStep) { maxStep = step; maxStepAt = [x, z, h, hx, hz]; }
      if (step / d > maxSlope) { maxSlope = step / d; maxSlopeAt = [x, z, h, hx, hz]; }
    }
  }
  return {
    finite,
    maxStep,
    maxSlope,
    maxStepAt,
    maxSlopeAt,
    coreSlopeMean: coreSlopes.reduce((a, b) => a + b, 0) / coreSlopes.length,
    coreSlopeP95: percentile(coreSlopes, 0.95),
    coreSlopeMax: Math.max(...coreSlopes),
  };
}, { route, connector, clearing });

const interactions = (page) => page.evaluate(() => {
  const lab = window.lab;
  const world = lab.world;
  const half = lab.THREE.DataUtils.fromHalfFloat;
  const image = lab.air.uniforms.tHeight.value.image.data;
  const kind = lab.air.uniforms.tKind.value.image.data;
  const read = (x, z) => {
    const i = Math.floor((x + 128) / 0.5), j = Math.floor((z + 128) / 0.5);
    const cellX = -128 + (i + 0.5) * 0.5, cellZ = -128 + (j + 0.5) * 0.5;
    const k = (j * 512 + i) * 4;
    return {
      cellX,
      cellZ,
      textureHeight: half(image[k]),
      groundCell: world.ground(cellX, cellZ),
      dug: half(image[k + 1]),
      bare: half(image[k + 2]),
      dugAt: world.dugAt(cellX, cellZ),
      path: world.pathAt(cellX, cellZ),
      grass: world.grassAt(cellX, cellZ),
      flower: kind[k + 2] / 255,
      tiles: [...lab.ruin.tiles],
      bared: world.bared,
    };
  };
  const points = [
    [33.5, -74],
    [29, -79],
    [24, -80],
  ];
  const digs = [];
  for (const [x, z] of points) {
    const before = read(x, z);
    lab.teleport(x, z, x + 1, z);
    lab.step(1 / 60, 60);
    const cells = world.dig(x, z, 2.8, 0.9);
    lab.step(1 / 60, 120);
    const after = read(x, z);
    const feet = lab.walker.feet;
    const foot = {
      y: feet.y,
      ground: world.walk(feet.x, feet.z, feet.y),
      error: Math.abs(feet.y - world.walk(feet.x, feet.z, feet.y)),
      grounded: lab.walker.grounded,
    };
    world.unbare(0);
    lab.step(1 / 60, 180);
    const restored = read(x, z);
    digs.push({ point: [x, z], before, after, foot, restored, cells });
  }
  const walkPoints = [
    [40, -66], [38, -69], [35, -72], [33.5, -74], [32, -76], [29, -79], [24, -80],
    [28, -50], [34, -59], [40, -66], [46, -73], [52, -79], [57, -84], [56, -83],
    [57, 12], [70, 18], [84, 24], [94, 31],
    [-18, 31.4], [-26, 32.5], [-50, 34.5], [-80, 36.8], [-83, 40],
  ];
  const walking = walkPoints.map(([x, z]) => {
    lab.teleport(x, z, x + 1, z);
    lab.step(1 / 60, 3);
    const feet = lab.walker.feet;
    const ground = world.walk(feet.x, feet.z, feet.y);
    return {
      target: [x, z],
      feet: [feet.x, feet.y, feet.z],
      ground,
      error: Math.abs(feet.y - ground),
      grounded: lab.walker.grounded,
    };
  });
  const resetPoint = [33.5, -74];
  const resetBefore = read(...resetPoint);
  lab.teleport(...resetPoint, resetPoint[0] + 1, resetPoint[1]);
  world.dig(resetPoint[0], resetPoint[1], 2.8, 1.0);
  lab.step(1 / 60, 150);
  const resetDamaged = read(...resetPoint);
  lab.reset();
  lab.step(1 / 60, 180);
  const resetRestored = read(...resetPoint);

  const timePoint = [24, -80];
  lab.time.forget(0);
  lab.step(1 / 60, 30);
  const timeBefore = read(...timePoint);
  const timeCells = world.dig(timePoint[0], timePoint[1], 2.5, 0.95);
  lab.step(1 / 60, 100);
  const timeDamaged = { ...read(...timePoint), entries: lab.time.entries };
  let maxBack = 0;
  lab.time.hold(true, 1 / 60, lab.walker.feet, lab.camera.position);
  lab.step(1 / 60, 1);
  for (let i = 0; i < 600; i++) {
    lab.time.hold(true, 1 / 60, lab.walker.feet, lab.camera.position);
    lab.step(1 / 60, 1);
    maxBack = Math.max(maxBack, lab.time.back);
    if (lab.time.phase === 'still' && lab.time.left === 0) break;
  }
  const timeRewound = {
    ...read(...timePoint),
    phase: lab.time.phase,
    left: lab.time.left,
    entries: lab.time.entries,
    maxBack,
  };
  lab.time.hold(false, 1 / 60, lab.walker.feet, lab.camera.position);
  lab.time.end();
  lab.step(1 / 60, 5);
  const timeFinal = { ...read(...timePoint), phase: lab.time.phase, entries: lab.time.entries };
  if (Math.abs(world.dugAt(...timePoint)) > 1e-6) {
    world.unbare(0);
    lab.step(1 / 60, 120);
  }
  return {
    walkPoints,
    walking,
    digs,
    reset: { before: resetBefore, damaged: resetDamaged, restored: resetRestored },
    time: { cells: timeCells, before: timeBefore, damaged: timeDamaged, rewound: timeRewound, final: timeFinal },
  };
});

const performance = (page) => page.evaluate(() => {
  const lab = window.lab;
  const start = performance.now();
  lab.step(1 / 60, 120);
  return {
    frames: 120,
    ms: performance.now() - start,
    quality: document.body.dataset.quality ?? '',
    qualityFrameMs: lab.quality?.frameMs ?? null,
    render: {
      calls: lab.renderer.info.render.calls,
      triangles: lab.renderer.info.render.triangles,
      points: lab.renderer.info.render.points,
    },
    tiles: [...lab.ruin.tiles],
  };
});

const baselineServer = await serve(resolve(baselineRoot));
const browser = await chromium.launch({
  executablePath: chrome,
  headless: true,
  args: ['--mute-audio', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--enable-gpu'],
});
const currentErrors = [];
const baselineErrors = [];
const defaultErrors = [];
const page = await openPage(browser, currentErrors);
const baselinePage = await openPage(browser, baselineErrors);

try {
  const httpStatus = (await fetch('http://127.0.0.1:5550/?sandbox&capture')).status;
  const currentLoad = await load(page, currentUrl);
  const baselineLoad = await load(baselinePage, `http://127.0.0.1:${baselineServer.address().port}/?sandbox&capture`);
  const current = await gameState(page);
  const baseline = await gameState(baselinePage);
  const currentSamples = await sampleAtlas(page, samplePoints);
  const baselineSamples = await sampleAtlas(baselinePage, samplePoints);
  const terrain = await terrainScan(page);
  const interaction = await interactions(page);
  const highPerformance = await performance(page);
  const baselinePerf = JSON.parse(await readFile(baselinePerfPath, 'utf8'));
  const currentPerf = JSON.parse(await readFile(currentPerfPath, 'utf8'));

  const atlas = new Map(currentSamples.map((sample, index) => [samplePoints[index].join(','), { current: sample, baseline: baselineSamples[index] }]));
  const rows = (points) => points.map((point) => atlas.get(point.join(',')));
  const routeRows = rows(routePoints);
  const connectorRows = rows(connectorPoints);
  const connectorInnerRows = rows(connectorInnerPoints);
  const trailRows = rows(trailPoints);
  const clearingRows = rows(clearingPoints);
  const clearingCoreRows = rows(clearingCorePoints);
  const protectedRows = rows(protectedPoints);
  const c1Rows = rows(c1Points);
  const c3aRows = rows(c3aPoints);
  const c3bRows = rows(c3bPoints);
  const tree38Rows = rows(tree38Points);
  const centralRows = rows(centralPoints);
  const unaffectedRows = rows(unaffectedPoints);
  const c3cGridRows = rows(c3cGridPoints);

  const maxOf = (list, pick) => Math.max(...list.map((row) => Math.abs(pick(row.current) - pick(row.baseline))));
  const maxProtectedHeight = maxOf(protectedRows, (row) => row.ground);
  const maxProtectedPath = maxOf(protectedRows, (row) => row.path);
  const maxProtectedGrass = maxOf(protectedRows, (row) => row.grass);
  const maxProtectedFlower = maxOf(protectedRows, (row) => row.flower);
  const maxC1Height = maxOf(c1Rows, (row) => row.ground);
  const maxC1Path = maxOf(c1Rows, (row) => row.path);
  const maxC1Grass = maxOf(c1Rows, (row) => row.grass);
  const maxC1Flower = maxOf(c1Rows, (row) => row.flower);
  const maxC3AHeight = maxOf(c3aRows, (row) => row.ground);
  const maxC3APath = maxOf(c3aRows, (row) => row.path);
  const maxC3AGrass = maxOf(c3aRows, (row) => row.grass);
  const maxC3AFlower = maxOf(c3aRows, (row) => row.flower);
  const maxC3BHeight = maxOf(c3bRows, (row) => row.ground);
  const maxC3BPath = maxOf(c3bRows, (row) => row.path);
  const maxC3BGrass = maxOf(c3bRows, (row) => row.grass);
  const maxC3BFlower = maxOf(c3bRows, (row) => row.flower);
  const maxTree38Height = maxOf(tree38Rows, (row) => row.ground);
  const maxCentralHeight = maxOf(centralRows, (row) => row.ground);
  const maxUnaffectedHeight = maxOf(unaffectedRows, (row) => row.ground);
  const maxConnectorHeight = maxOf(connectorRows, (row) => row.ground);
  const gridAtlas = new Map(c3cGridRows.map((row) => [row.current.x + ',' + row.current.z, row]));
  let maxAddedStep = 0, maxAddedStepAt = null;
  for (const row of c3cGridRows) {
    const east = gridAtlas.get((row.current.x + 1) + ',' + row.current.z);
    const north = gridAtlas.get(row.current.x + ',' + (row.current.z + 1));
    for (const pair of [east, north]) {
      if (!pair) continue;
      const a = row.current.ground - row.baseline.ground;
      const b = pair.current.ground - pair.baseline.ground;
      if (Math.abs(b - a) > maxAddedStep) {
        maxAddedStep = Math.abs(b - a);
        maxAddedStepAt = [row.current.x, row.current.z, pair.current.x, pair.current.z, a, b];
      }
    }
  }
  const routeRise = routeRows.map((row) => row.current.ground - row.baseline.ground);
  const routePathSlope = routeRows.slice(1).map((row, index) => {
    const a = routeRows[index].current, b = row.current;
    return Math.abs(b.ground - a.ground) / Math.hypot(b.x - a.x, b.z - a.z);
  });
  const routeMaxSlope = Math.max(...routePathSlope);
  const routePeakRise = Math.max(...routeRise);
  const routeStartRise = routeRise[0];
  const routeEndRise = routeRise.at(-1);
  const routeStartFade = Math.abs(routeStartRise) < 0.03;
  const routeEndFade = Math.abs(routeEndRise) < 0.16;
  const trailRise = trailRows.map((row) => row.current.ground - row.baseline.ground);
  const trailPeakRise = Math.max(...trailRise);
  const clearingCenter = atlas.get('24,-80');
  const clearingHeightRange = Math.max(...clearingRows.map((row) => row.current.ground)) -
    Math.min(...clearingRows.map((row) => row.current.ground));
  const clearingCoreHeightRange = Math.max(...clearingCoreRows.map((row) => row.current.ground)) -
    Math.min(...clearingCoreRows.map((row) => row.current.ground));
  const clearingMaxRise = Math.max(...clearingRows.map((row) => row.current.ground - row.baseline.ground));
  const clearingCoreRise = clearingCoreRows.map((row) => row.current.ground - row.baseline.ground);
  const clearingCoreRiseMin = Math.min(...clearingCoreRise);
  const clearingCoreRiseMax = Math.max(...clearingCoreRise);
  const connectorPath = connectorInnerRows.map((row) => row.current.path);
  const connectorPathGain = connectorInnerRows.map((row) => row.current.path - row.baseline.path);
  const connectorGrassDrop = connectorInnerRows.map((row) => row.baseline.grass - row.current.grass);
  const connectorJoint = connectorRows.at(-1);
  const routeDensity = routeRows.map((row) => row.current);
  const trailDensity = trailRows.map((row) => row.current);
  const coreFlowerRatio = clearingCoreRows.map((row) => row.baseline.flower > 1e-6 ? row.current.flower / row.baseline.flower : 1);
  const coreGrassRatio = clearingCoreRows.map((row) => row.baseline.grass > 1e-6 ? row.current.grass / row.baseline.grass : 1);
  const coreFlowerDropMean = 1 - coreFlowerRatio.reduce((sum, value) => sum + value, 0) / coreFlowerRatio.length;
  const coreGrassDropMean = 1 - coreGrassRatio.reduce((sum, value) => sum + value, 0) / coreGrassRatio.length;
  const mapErrors = currentSamples.map((row) => Math.abs(row.textureHeight - row.groundCell));
  const maxMapHeightError = Math.max(...mapErrors);
  const walking = interaction.walking;
  const maxWalkError = Math.max(...walking.map((row) => row.error));
  const digs = interaction.digs.map((dig) => {
    const drop = dig.before.textureHeight - dig.after.textureHeight;
    const mapError = Math.abs(dig.after.textureHeight - dig.after.groundCell);
    const dugError = Math.abs(dig.after.dug - dig.after.dugAt);
    const restored = {
      height: Math.abs(dig.restored.textureHeight - dig.before.textureHeight) < 1e-4,
      dug: Math.abs(dig.restored.dug) < 1e-6,
      bare: Math.abs(dig.restored.bare) < 1e-6,
      path: Math.abs(dig.restored.path - dig.before.path) < 1e-6,
      grass: Math.abs(dig.restored.grass - dig.before.grass) < 1e-6,
      flower: Math.abs(dig.restored.flower - dig.before.flower) < 1e-6,
      tiles: dig.restored.tiles.every((value) => value === 0),
    };
    return { ...dig, drop, mapError, dugError, restored };
  });
  const maxDigFootError = Math.max(...digs.map((dig) => dig.foot.error));
  const resetRestored = {
    height: Math.abs(interaction.reset.restored.textureHeight - interaction.reset.before.textureHeight) < 1e-4,
    dug: Math.abs(interaction.reset.restored.dug) < 1e-6,
    bare: Math.abs(interaction.reset.restored.bare) < 1e-6,
    path: Math.abs(interaction.reset.restored.path - interaction.reset.before.path) < 1e-6,
    grass: Math.abs(interaction.reset.restored.grass - interaction.reset.before.grass) < 1e-6,
    flower: Math.abs(interaction.reset.restored.flower - interaction.reset.before.flower) < 1e-6,
    tiles: interaction.reset.restored.tiles.every((value) => value === 0),
  };
  const resetDamaged = interaction.reset.damaged.dug < -0.2 && interaction.reset.damaged.bare > 0.9;
  const timeRestored = {
    height: Math.abs(interaction.time.final.textureHeight - interaction.time.before.textureHeight) < 1e-4,
    dug: Math.abs(interaction.time.final.dug) < 1e-6,
    bare: Math.abs(interaction.time.final.bare) < 1e-6,
    path: Math.abs(interaction.time.final.path - interaction.time.before.path) < 1e-6,
    grass: Math.abs(interaction.time.final.grass - interaction.time.before.grass) < 1e-6,
    flower: Math.abs(interaction.time.final.flower - interaction.time.before.flower) < 1e-6,
    tiles: interaction.time.final.tiles.every((value) => value === 0),
    idle: interaction.time.final.phase === 'idle',
  };
  const performanceLimit = Math.min(
    baselinePerf.summary.worldMedianMs * 1.15,
    baselinePerf.summary.worldMedianMs + 250,
  );

  await page.evaluate(() => {
    window.lab.view([48, 10, -55], [38, 3.9, -69]);
    window.lab.step(1 / 60, 30);
  });
  await page.screenshot({ path: '_verify_c3c_connector.png' });
  await page.evaluate(() => {
    window.lab.view([42, 9, -58], [31, 3.7, -77]);
    window.lab.step(1 / 60, 30);
  });
  await page.screenshot({ path: '_verify_c3c_route.png' });
  await page.evaluate(() => {
    window.lab.view([38, 11, -63], [24, 3.7, -80]);
    window.lab.step(1 / 60, 30);
  });
  await page.screenshot({ path: '_verify_c3c_clearing.png' });
  await page.evaluate(() => {
    const lab = window.lab;
    lab.view([34, 9, -66], [24, 3.0, -80]);
    lab.world.dig(24, -80, 2.8, 0.9);
    lab.step(1 / 60, 120);
  });
  await page.screenshot({ path: '_verify_c3c_dig.png' });
  await page.evaluate(() => {
    window.lab.world.unbare(0);
    window.lab.step(1 / 60, 180);
    window.lab.reset();
    window.lab.step(1 / 60, 120);
  });

  await baselinePage.close();
  await new Promise((done) => baselineServer.close(done));
  const defaultPage = await openPage(browser, defaultErrors);
  const defaultLoad = await load(defaultPage, defaultUrl);
  const defaultPerformance = await performance(defaultPage);
  await defaultPage.close();

  const errors = [...new Set([
    ...currentErrors,
    ...baselineErrors,
    ...defaultErrors,
    ...current.errors,
    ...baseline.errors,
  ])];
  const checks = {
    http200: httpStatus === 200,
    liveBuild: current.build.includes('C5KyJOD8'),
    baselineBuild: baseline.build.includes('Bn6g_D08'),
    fixedMap: current.map.x === -128 && current.map.y === -128 &&
      Math.abs(current.map.z - 1 / 256) < 1e-12 && current.map.w === 256 &&
      current.heightShape.join('x') === '512x512' && current.kindShape.join('x') === '512x512' &&
      current.state.size === 256 && current.state.cell === 1 && current.edge === 116,
    grassInstances: JSON.stringify(current.seeds) === JSON.stringify(baseline.seeds) &&
      JSON.stringify(current.seeds) === JSON.stringify([110000, 110000, 300000, 420000]),
    treesUnchanged: JSON.stringify(current.trees) === JSON.stringify(baseline.trees) &&
      current.trees.IDs.length === 42 && current.trees.parts === 272 && current.trees.colliders === 48,
    spellsUnchanged: JSON.stringify(current.spells) === JSON.stringify(baseline.spells) && current.spells.length === 19,
    protectedAreas: maxProtectedHeight < 1e-5 && maxProtectedPath < 1e-6 &&
      maxProtectedGrass < 1e-6 && maxProtectedFlower < 1e-6,
    c1NoRegression: maxC1Height < 1e-5 && maxC1Path < 1e-6 && maxC1Grass < 1e-6 && maxC1Flower < 1e-6,
    c3aNoRegression: maxC3AHeight < 1e-5 && maxC3APath < 1e-6 && maxC3AGrass < 1e-6 && maxC3AFlower < 1e-6,
    c3bNoRegression: maxC3BHeight < 1e-5 && maxC3BPath < 1e-6 && maxC3BGrass < 1e-6 && maxC3BFlower < 1e-6,
    tree38Held: maxTree38Height < 1e-5,
    unaffectedTerrain: maxCentralHeight < 1e-5 && maxUnaffectedHeight < 1e-5,
    trailShape: trailPeakRise >= 0.16 && trailPeakRise <= 0.22 && routeStartFade && routeEndFade,
    ridgeContinuous: terrain.finite && routeMaxSlope < 0.14 && maxAddedStep < 0.14,
    clearingNatural: clearingCoreHeightRange > 0.02 && clearingCoreHeightRange < 0.18 &&
      clearingCoreRiseMax >= 0.18 && clearingCoreRiseMax <= 0.24 &&
      clearingCoreRiseMin >= 0.14 && clearingCoreRiseMax - clearingCoreRiseMin <= 0.1,
    clearingCoreSlope: terrain.coreSlopeP95 <= 0.055 && terrain.coreSlopeMax <= 0.08,
    trailDensity: trailDensity.every((row) => row.path > 0.78 && row.grass < 0.22),
    clearingDensity: clearingCenter.current.path < 0.15 &&
      clearingCenter.current.grass > 0.55 && clearingCenter.current.grass < 0.9 &&
      coreFlowerDropMean >= 0.55 && coreFlowerDropMean <= 0.65 &&
      coreGrassDropMean >= 0.12 && coreGrassDropMean <= 0.18,
    connectorDensity: connectorInnerRows.length >= 8 &&
      Math.max(...connectorPathGain) > 0.08 && Math.max(...connectorPathGain) < 0.35 &&
      Math.max(...connectorGrassDrop) > 0.05 && Math.max(...connectorGrassDrop) < 0.35,
    connectorHeightHeld: maxConnectorHeight < 1e-5,
    mapMatchesGround: maxMapHeightError < 0.02,
    walkingFollowsGround: walking.every((row) => row.grounded && row.error === 0),
    digChangesGround: digs.every((dig) => dig.cells > 0 && dig.drop > 0.45 && dig.after.dug < -0.45 &&
      dig.after.bare > 0.9 && dig.after.grass < 0.02 &&
      dig.mapError < 0.02 && dig.dugError < 0.02),
    digPhysical: digs.every((dig) => dig.after.tiles[0] > 0 && dig.foot.grounded && dig.foot.error === 0),
    digRestores: digs.every((dig) => Object.values(dig.restored).every(Boolean)),
    resetRestores: resetDamaged && Object.values(resetRestored).every(Boolean),
    timeRestores: interaction.time.damaged.dug < -0.2 && interaction.time.damaged.bare > 0.9 &&
      interaction.time.rewound.maxBack > 0 && Object.values(timeRestored).every(Boolean),
    tilesIdle: current.tiles.every((value) => value === 0) && highPerformance.tiles.every((value) => value === 0),
    shadows: current.shadows.some((light) => light.cast && light.map.join('x') === '2048x2048' &&
      light.camera.left === -120 && light.camera.right === 120 &&
      light.camera.top === 120 && light.camera.bottom === -120 && light.camera.far === 360) &&
      current.largeReceivers.some((mesh) => mesh.vertices === 262144 && !mesh.cast),
    performanceBudget: baselinePerf.summary.worldMs.length === 3 && currentPerf.summary.worldMs.length === 3 &&
      currentPerf.summary.worldMedianMs <= performanceLimit &&
      Number.isFinite(highPerformance.ms) && highPerformance.ms > 0 &&
      Number.isFinite(defaultPerformance.ms) && defaultPerformance.ms > 0,
    noRuntimeErrors: errors.length === 0,
  };
  const ok = Object.values(checks).every(Boolean);

  const report = {
    ok,
    target: {
      httpStatus,
      currentBuild: current.build,
      baselineBuild: baseline.build,
      currentQuality: current.quality,
      defaultQuality: defaultPerformance.quality,
      physicalTilesIdle: current.tiles,
    },
    init: {
      currentHigh: currentLoad,
      baseline: baselineLoad,
      currentDefault: defaultLoad,
    },
    geometry: {
      routeSamples: routeRows.length,
      trailSamples: trailRows.length,
      routePeakRise,
      trailPeakRise,
      routeStartRise,
      routeEndRise,
      trailProfile: trailRows.map((row) => ({
        x: row.current.x,
        z: row.current.z,
        current: row.current.ground,
        baseline: row.baseline.ground,
        rise: row.current.ground - row.baseline.ground,
      })),
      routeMaxSlope,
      terrain,
      addedRelief: {
        maxStep: maxAddedStep,
        at: maxAddedStepAt,
      },
      clearing: {
        center: clearingCenter.current,
        baselineCenter: clearingCenter.baseline,
        heightRange: clearingHeightRange,
        coreHeightRange: clearingCoreHeightRange,
        maxRise: clearingMaxRise,
        coreRiseMin: clearingCoreRiseMin,
        coreRiseMax: clearingCoreRiseMax,
        coreFlowerDropMean,
        coreGrassDropMean,
        coreSamples: clearingCorePoints.length,
      },
      connector: {
        samples: connectorRows.length,
        innerSamples: connectorInnerRows.length,
        maxHeightDiff: maxConnectorHeight,
        pathMin: Math.min(...connectorPath),
        pathMax: Math.max(...connectorPath),
        maxPathGain: Math.max(...connectorPathGain),
        maxGrassDrop: Math.max(...connectorGrassDrop),
        joint: {
          path: connectorJoint.current.path,
          pathGain: connectorJoint.current.path - connectorJoint.baseline.path,
          grassDrop: connectorJoint.baseline.grass - connectorJoint.current.grass,
        },
      },
    },
    controls: {
      maxProtectedHeight,
      maxProtectedPath,
      maxProtectedGrass,
      maxProtectedFlower,
      maxUnaffectedHeight,
      maxCentralHeight,
      maxC1Height,
      maxC1Path,
      maxC1Grass,
      maxC1Flower,
      maxC3AHeight,
      maxC3APath,
      maxC3AGrass,
      maxC3AFlower,
      maxC3BHeight,
      maxC3BPath,
      maxC3BGrass,
      maxC3BFlower,
      maxTree38Height,
      maxMapHeightError,
      maxWalkError,
      maxDigFootError,
      trees: current.trees,
      spells: current.spells,
      seeds: current.seeds,
      shadows: current.shadows,
      largeReceivers: current.largeReceivers,
    },
    walking,
    dig: digs.map(({ point, cells, drop, before, after, foot, restored, restored: restore, mapError, dugError }) => ({
      point,
      cells,
      drop,
      before,
      after,
      foot,
      restored,
      restore,
      mapErrors: { height: mapError, dug: dugError },
    })),
    reset: { damaged: resetDamaged, restored: resetRestored, data: interaction.reset },
    time: { restored: timeRestored, data: interaction.time },
    performance: {
      baseline: baselinePerf,
      current: currentPerf,
      worldMedianLimitMs: performanceLimit,
      high: highPerformance,
      default: defaultPerformance,
      render: current.render,
    },
    errors,
    checks,
  };
  await writeFile('_c3c_impl_verify.json', `${JSON.stringify(report, null, 2)}\n`, 'utf8');
  console.log(JSON.stringify(report, null, 2));
  if (!ok) process.exitCode = 1;
} finally {
  await browser.close();
  if (baselineServer.listening) await new Promise((done) => baselineServer.close(done));
}
