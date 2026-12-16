// C2 terrain compatibility probe for build DobiSAzY.
// It tests the live 5550 build and compares unaffected places with the pre-C1 backup.
import { chromium } from 'playwright-core';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize, resolve } from 'node:path';
import { writeFile } from 'node:fs/promises';

const baselineRoot = process.env.C1_BASELINE_DIST || String.raw`D:\Codex++\backups\small-magic-c1-pre-20261204-074355\dist`;
const currentUrl = process.env.C2_URL || 'http://127.0.0.1:5550/?sandbox&capture';
const chrome = process.env.CHROME || String.raw`C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe`;
const expectedBuild = process.env.C2_EXPECTED_BUILD || 'C5KyJOD8';
const expectedBaselineBuild = process.env.C2_BASELINE_BUILD || 'Bn6g_D08';
const TILES_LIMIT = 2304;
const types = {
  '.webp': 'image/webp',
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.json': 'application/json',
  '.ogg': 'audio/ogg',
  '.wasm': 'application/wasm',
};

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
  return browser.newPage({ viewport: { width: 1440, height: 900 } }).then(async (page) => {
    page.on('pageerror', (error) => errors.push('PAGE ' + error.message));
    page.on('console', (message) => {
      const text = message.text();
      if (message.type() === 'error' && !/Failed to load resource/i.test(text)) {
        errors.push('CONSOLE ' + text.slice(0, 500));
      }
    });
    return page;
  });
}

async function load(page, url) {
  await page.goto(url, { waitUntil: 'load' });
  await page.waitForFunction(() => window.lab?.ready, null, { timeout: 60000 });
  await page.evaluate(() => {
    window.lab.begin?.();
    window.lab.step(1 / 60, 120);
  });
}

function distanceToSegment(x, z, a, b) {
  const dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz;
  let t = ((x - a[0]) * dx + (z - a[1]) * dz) / l2;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t);
}

const c1Trail = [[28, -50], [34, -59], [40, -66], [46, -73], [52, -79], [57, -84]];
const c1Clear = [56, -83];
const c3cWorkArea = [4, 50, -96, -58];
const outsidePoints = [];
for (let z = -100; z <= 100; z += 20) {
  for (let x = -100; x <= 100; x += 20) {
    const radial = Math.hypot(x, z + 4);
    const trailDistance = Math.min(...c1Trail.slice(1).map((point, i) => distanceToSegment(x, z, c1Trail[i], point)));
    const inC3cWorkArea = x >= c3cWorkArea[0] && x <= c3cWorkArea[1] &&
      z >= c3cWorkArea[2] && z <= c3cWorkArea[3];
    if (!inC3cWorkArea && radial <= 112 && trailDistance >= 24 && Math.hypot(x - c1Clear[0], z - c1Clear[1]) >= 28) {
      outsidePoints.push([x, z]);
    }
  }
}
const controlPoints = [
  [0, -20], [1.5, -2], [5, -31], [0, 4.5], [-14, 2.5], [19, 5],
  [-22, 19.9], [-10, 30.3], [22.5, 20.9], [27, 42], [4, 72],
  [110, -20], [-90, -70], [116, -4], [0, -120],
];
const samplePoints = [...new Map([...outsidePoints, ...controlPoints].map((point) => [point.join(','), point])).values()];

const gameState = (page) => page.evaluate(() => {
  const lab = window.lab;
  const world = lab.world;
  const shadows = [];
  const shadowMeshStats = { receivers: 0, casters: 0, largeReceivers: [] };
  const seedCounts = [];
  lab.scene.traverse((object) => {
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
    if (object.isMesh) {
      const vertices = object.geometry?.attributes?.position?.count ?? 0;
      if (object.receiveShadow) shadowMeshStats.receivers++;
      if (object.castShadow) shadowMeshStats.casters++;
      if (object.receiveShadow && vertices >= 200000) {
        shadowMeshStats.largeReceivers.push({
          vertices,
          index: object.geometry?.index?.count ?? 0,
          land: Boolean(object.material?.uniforms?.tHeight && object.material?.uniforms?.tKind),
        });
      }
    }
    if (object.geometry?.getAttribute?.('seed') && object.geometry.instanceCount) {
      seedCounts.push(object.geometry.instanceCount);
    }
  });
  return {
    build: document.querySelector('#ver')?.textContent ?? '',
    map: { ...lab.air.uniforms.uMap.value },
    heightShape: [lab.air.uniforms.tHeight.value.image.width, lab.air.uniforms.tHeight.value.image.height],
    kindShape: [lab.air.uniforms.tKind.value.image.width, lab.air.uniforms.tKind.value.image.height],
    state: { size: world.state.N, cell: world.state.cell },
    edge: world.edge,
    trees: {
      arrayLength: world.trees.length,
      ids: world.trees.filter(Boolean).map((tree) => tree.id),
      entities: world.trees.filter((tree) => tree?.kind).length,
      bushes: world.trees.filter((tree) => tree && !tree.kind).length,
      signature: world.trees.filter(Boolean).map((tree) => ({
        id: tree.id,
        kind: tree.kind ?? 'bush',
        x: tree.x,
        z: tree.z,
        parts: tree.parts?.length ?? 0,
      })),
    },
    spells: lab.spells.keys(),
    seedCounts: seedCounts.sort((a, b) => a - b),
    parts: world.parts.length,
    colliders: world.colliders.length,
    shadows,
    shadowMeshStats,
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
      groundCell: world.ground(cellX, cellZ),
      textureHeight: half(height[k]),
      dug: half(height[k + 1]),
      bare: half(height[k + 2]),
      path: world.pathAt(cellX, cellZ),
      grass: world.grassAt(cellX, cellZ),
      flower: kind[k + 2] / 255,
    };
  });
}, points);

const terrainScan = (page) => page.evaluate(() => {
  const world = window.lab.world;
  const d = 0.5;
  let maxStep = 0;
  let maxSlope = 0;
  let finite = true;
  for (let z = -104; z <= -62; z += d) {
    for (let x = 22; x <= 74; x += d) {
      const h = world.ground(x, z);
      const hx = world.ground(x + d, z);
      const hz = world.ground(x, z + d);
      if (![h, hx, hz].every(Number.isFinite)) finite = false;
      const step = Math.max(Math.abs(hx - h), Math.abs(hz - h));
      maxStep = Math.max(maxStep, step);
      maxSlope = Math.max(maxSlope, step / d);
    }
  }
  let boundaryMaxStep = 0;
  let boundaryFinite = true;
  for (let a = -2.0; a <= -0.1; a += 0.02) {
    let last = null;
    for (let r = 100; r <= 121; r += 0.5) {
      const h = world.ground(Math.cos(a) * r, -4 + Math.sin(a) * r);
      if (!Number.isFinite(h)) boundaryFinite = false;
      if (last !== null) boundaryMaxStep = Math.max(boundaryMaxStep, Math.abs(h - last));
      last = h;
    }
  }
  const path = [[28, -50], [34, -59], [40, -66], [46, -73], [52, -79], [57, -84]];
  let maxPathSlope = 0;
  for (let i = 0; i < path.length - 1; i++) {
    const [x0, z0] = path[i], [x1, z1] = path[i + 1];
    const length = Math.hypot(x1 - x0, z1 - z0);
    const n = Math.ceil(length / 0.5);
    for (let q = 0; q < n; q++) {
      const a = q / n, b = (q + 1) / n;
      const ha = world.ground(x0 + (x1 - x0) * a, z0 + (z1 - z0) * a);
      const hb = world.ground(x0 + (x1 - x0) * b, z0 + (z1 - z0) * b);
      maxPathSlope = Math.max(maxPathSlope, Math.abs(hb - ha) / (length / n));
    }
  }
  return { finite, maxStep, maxSlope, boundaryFinite, boundaryMaxStep, maxPathSlope };
});

const baselineServer = await serve(resolve(baselineRoot));
const browser = await chromium.launch({
  executablePath: chrome,
  headless: true,
  args: ['--mute-audio', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--enable-gpu'],
});
const currentErrors = [];
const baselineErrors = [];
const page = await openPage(browser, currentErrors);
const baselinePage = await openPage(browser, baselineErrors);

try {
  await load(page, currentUrl);
  await load(baselinePage, `http://127.0.0.1:${baselineServer.address().port}/?sandbox&capture`);

  const current = await gameState(page);
  const baseline = await gameState(baselinePage);
  const currentSamples = await sampleAtlas(page, samplePoints);
  const baselineSamples = await sampleAtlas(baselinePage, samplePoints);
  const outsideDiffs = currentSamples.map((sample, i) => {
    const other = baselineSamples[i];
    return {
      x: sample.x,
      z: sample.z,
      height: Math.abs(sample.textureHeight - other.textureHeight),
      ground: Math.abs(sample.ground - other.ground),
      path: Math.abs(sample.path - other.path),
      grass: Math.abs(sample.grass - other.grass),
      flower: Math.abs(sample.flower - other.flower),
    };
  });
  const maxOutsideDiff = Math.max(...outsideDiffs.flatMap((row) => [
    row.height, row.ground, row.path, row.grass, row.flower,
  ]));

  const c1DensityPoints = [
    ["trail-start", 28, -50],
    ["trail-mid", 40, -66],
    ["trail-end", 56.5, -83.5],
    ["clearing-edge-a", 50, -89],
    ["clearing-edge-b", 63, -79],
    ["outside", 69, -95],
  ];
  const c1Samples = await sampleAtlas(page, c1DensityPoints.map(([, x, z]) => [x, z]));
  const c1Density = c1DensityPoints.map(([name], i) => ({ name, ...c1Samples[i] }));
  const terrain = await terrainScan(page);

  const staticWalking = await page.evaluate(() => {
    const lab = window.lab;
    const points = [
      [28, -50], [34, -59], [40, -66], [46, -73], [52, -79], [57, -84],
      [50, -89], [56, -83], [63, -79], [69, -95],
    ];
    return points.map(([x, z]) => {
      lab.teleport(x, z, x + 1, z);
      lab.step(1 / 60, 4);
      const feet = lab.walker.feet;
      const ground = lab.world.walk(feet.x, feet.z, feet.y);
      return {
        target: [x, z],
        feet: [feet.x, feet.y, feet.z],
        ground,
        error: Math.abs(feet.y - ground),
        grounded: lab.walker.grounded,
      };
    });
  });

  const interactions = await page.evaluate((tilesLimit) => {
    const lab = window.lab;
    const world = lab.world;
    const half = lab.THREE.DataUtils.fromHalfFloat;
    const height = lab.air.uniforms.tHeight.value.image.data;
    const kind = lab.air.uniforms.tKind.value.image.data;
    const readCell = (x, z) => {
      const i = Math.floor((x + 128) / 0.5);
      const j = Math.floor((z + 128) / 0.5);
      const cellX = -128 + (i + 0.5) * 0.5;
      const cellZ = -128 + (j + 0.5) * 0.5;
      const k = (j * 512 + i) * 4;
      return {
        cellX,
        cellZ,
        textureHeight: half(height[k]),
        dug: half(height[k + 1]),
        bare: half(height[k + 2]),
        groundCell: world.ground(cellX, cellZ),
        dugAt: world.dugAt(cellX, cellZ),
        path: world.pathAt(cellX, cellZ),
        grass: world.grassAt(cellX, cellZ),
        flower: kind[k + 2] / 255,
        tiles: [...lab.ruin.tiles],
        bared: world.bared,
      };
    };
    const localStep = (x, z, r = 8) => {
      const d = 0.5;
      let max = 0;
      for (let pz = Math.max(-127.5, z - r); pz <= Math.min(127.5, z + r); pz += d) {
        for (let px = Math.max(-127.5, x - r); px <= Math.min(127.5, x + r); px += d) {
          const h = world.ground(px, pz);
          const hx = world.ground(px + d, pz);
          const hz = world.ground(px, pz + d);
          max = Math.max(max, Math.abs(hx - h), Math.abs(hz - h));
        }
      }
      return max;
    };

    const cases = [
      { name: 'trail-shallow', x: 40, z: -66, r: 1.6, depth: 0.55 },
      { name: 'trail-mid', x: 48, z: -73, r: 2.2, depth: 0.85 },
      { name: 'clearing-center', x: 56, z: -83, r: 3.0, depth: 1.1 },
      { name: 'clearing-east', x: 63, z: -79, r: 2.4, depth: 0.75 },
      { name: 'original-central', x: 0, z: -20, r: 2.0, depth: 0.8 },
    ];
    const digs = [];
    for (const item of cases) {
      const before = readCell(item.x, item.z);
      lab.teleport(before.cellX, before.cellZ, before.cellX + 1, before.cellZ);
      lab.step(1 / 60, 60);
      const cells = world.dig(item.x, item.z, item.r, item.depth);
      lab.step(1 / 60, 120);
      const after = readCell(item.x, item.z);
      const feet = lab.walker.feet;
      const footGround = world.walk(feet.x, feet.z, feet.y);
      const foot = {
        x: feet.x,
        y: feet.y,
        z: feet.z,
        ground: footGround,
        error: Math.abs(feet.y - footGround),
        grounded: lab.walker.grounded,
      };
      const afterStep = localStep(item.x, item.z);
      world.unbare(0);
      lab.step(1 / 60, 180);
      const restored = readCell(item.x, item.z);
      digs.push({
        ...item,
        cells,
        before,
        after,
        restored,
        foot,
        afterStep,
      });
    }

    const resetCases = [
      { x: 56, z: -83, r: 2.8, depth: 1.0 },
      { x: 0, z: -20, r: 2.1, depth: 0.75 },
    ];
    const resetBefore = resetCases.map((item) => readCell(item.x, item.z));
    for (const item of resetCases) world.dig(item.x, item.z, item.r, item.depth);
    lab.step(1 / 60, 150);
    const resetDamaged = resetCases.map((item) => readCell(item.x, item.z));
    lab.reset();
    lab.step(1 / 60, 180);
    const resetRestored = resetCases.map((item) => readCell(item.x, item.z));

    lab.time.forget(0);
    lab.step(1 / 60, 30);
    const timeBefore = readCell(58, -86);
    const timeCells = world.dig(58, -86, 2.5, 0.95);
    lab.step(1 / 60, 100);
    const timeDamaged = { ...readCell(58, -86), entries: lab.time.entries };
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
      ...readCell(58, -86),
      phase: lab.time.phase,
      left: lab.time.left,
      entries: lab.time.entries,
      maxBack,
    };
    lab.time.hold(false, 1 / 60, lab.walker.feet, lab.camera.position);
    lab.time.end();
    lab.step(1 / 60, 5);
    const timeFinal = {
      ...readCell(58, -86),
      phase: lab.time.phase,
      entries: lab.time.entries,
    };
    if (Math.abs(world.dugAt(58, -86)) > 1e-6) {
      world.unbare(0);
      lab.step(1 / 60, 120);
    }

    const stressPoints = [
      [28, -50, 2.2, 0.65], [34, -59, 2.4, 0.7], [40, -66, 2.6, 0.8],
      [46, -73, 2.8, 0.85], [52, -79, 2.8, 0.9], [57, -84, 2.5, 0.75],
      [49, -88, 2.4, 0.7], [54, -90, 2.5, 0.75], [59, -88, 2.5, 0.8],
      [63, -82, 2.4, 0.75], [60, -77, 2.2, 0.65], [53, -78, 2.3, 0.7],
    ];
    const stressTiles = [];
    for (const [x, z, r, depth] of stressPoints) {
      world.dig(x, z, r, depth);
      lab.step(1 / 60, 100);
      stressTiles.push([...lab.ruin.tiles]);
    }
    const stressPeak = Math.max(...stressTiles.map((row) => row[0]));
    world.unbare(0);
    lab.step(1 / 60, 240);
    const stressRestored = {
      tiles: [...lab.ruin.tiles],
      bared: world.bared,
      dug: world.dugAt(56, -83),
    };

    lab.teleport(130, -4, 116, -4);
    lab.step(1 / 60, 2);
    const eastClamp = { x: lab.walker.feet.x, z: lab.walker.feet.z };
    lab.teleport(0, -130, 0, -100);
    lab.step(1 / 60, 2);
    const northClamp = { x: lab.walker.feet.x, z: lab.walker.feet.z };

    return {
      digs,
      reset: { before: resetBefore, damaged: resetDamaged, restored: resetRestored },
      time: {
        cells: timeCells,
        before: timeBefore,
        damaged: timeDamaged,
        rewound: timeRewound,
        final: timeFinal,
      },
      stress: { count: stressPoints.length, tiles: stressTiles, peak: stressPeak, limit: tilesLimit, restored: stressRestored },
      boundary: { edge: world.edge, eastClamp, northClamp },
    };
  }, TILES_LIMIT);

  await page.evaluate(() => {
    window.lab.view([30, 12, -44], [56, 4, -83]);
    window.lab.step(1 / 60, 60);
  });
  await page.screenshot({ path: '_verify_c2_path.png' });
  await page.evaluate(() => {
    const lab = window.lab;
    lab.view([45, 6.5, -73], [56, 3.8, -83]);
    lab.world.dig(56, -83, 3.0, 1.1);
    lab.step(1 / 60, 120);
  });
  await page.screenshot({ path: '_verify_c2_dig.png' });
  await page.evaluate(() => {
    window.lab.world.unbare(0);
    window.lab.step(1 / 60, 180);
    window.lab.reset();
    window.lab.step(1 / 60, 120);
  });

  const renderPerf = await page.evaluate(() => {
    const lab = window.lab;
    const start = performance.now();
    lab.step(1 / 60, 120);
    return {
      frames: 120,
      ms: performance.now() - start,
      render: {
        calls: lab.renderer.info.render.calls,
        triangles: lab.renderer.info.render.triangles,
        points: lab.renderer.info.render.points,
      },
      qualityFrameMs: lab.quality?.frameMs ?? null,
    };
  });

  const errors = [...new Set([...currentErrors, ...baselineErrors, ...current.errors, ...baseline.errors])];
  const digChecks = interactions.digs.map((item) => {
    const heightDrop = item.before.textureHeight - item.after.textureHeight;
    const groundDelta = item.after.groundCell - item.before.groundCell;
    const mapHeightError = Math.abs(item.after.textureHeight - item.after.groundCell);
    const mapDugError = Math.abs(item.after.dug - item.after.dugAt);
    const mapDeltaError = Math.abs(groundDelta - item.after.dug);
    const pathHeld = Math.abs(item.after.path - item.before.path) < 1e-6;
    const grassHeld = item.after.grass <= item.before.grass + 1e-6;
    const flowerHeld = item.before.flower <= 0.01 || item.after.flower <= item.before.flower + 1e-6;
    const restored = {
      height: Math.abs(item.restored.textureHeight - item.before.textureHeight) < 1e-4,
      dug: Math.abs(item.restored.dug) < 1e-6,
      bare: Math.abs(item.restored.bare) < 1e-6,
      path: Math.abs(item.restored.path - item.before.path) < 1e-6,
      grass: Math.abs(item.restored.grass - item.before.grass) < 1e-6,
      flower: Math.abs(item.restored.flower - item.before.flower) < 1e-6,
      tiles: item.restored.tiles.every((value) => value === 0),
    };
    return {
      name: item.name,
      cellsPositive: item.cells > 0,
      heightChanged: heightDrop > 0.2,
      dugNegative: item.after.dug < -0.2,
      bareShown: item.after.bare > 0.9,
      mapsCoherent: mapHeightError < 0.02 && mapDugError < 0.02 && mapDeltaError < 0.03,
      kindCoherent: pathHeld && grassHeld && flowerHeld,
      physicalTiles: item.after.tiles[0] > 0 && item.after.tiles[0] <= TILES_LIMIT,
      footGrounded: item.foot.grounded && item.foot.error < 0.03,
      localHeightFinite: item.afterStep < 1.2,
      restored: Object.values(restored).every(Boolean),
      measurements: {
        heightDrop,
        groundDelta,
        mapHeightError,
        mapDugError,
        mapDeltaError,
        afterStep: item.afterStep,
        tiles: item.after.tiles,
      },
      restoredParts: restored,
    };
  });

  const resetChecks = interactions.reset.restored.map((item, i) => ({
    damaged: interactions.reset.damaged[i].dug < -0.2 && interactions.reset.damaged[i].bare > 0.9,
    height: Math.abs(item.textureHeight - interactions.reset.before[i].textureHeight) < 1e-4,
    dug: Math.abs(item.dug) < 1e-6,
    bare: Math.abs(item.bare) < 1e-6,
    kind: Math.abs(item.path - interactions.reset.before[i].path) < 1e-6 &&
      Math.abs(item.grass - interactions.reset.before[i].grass) < 1e-6 &&
      Math.abs(item.flower - interactions.reset.before[i].flower) < 1e-6,
    tiles: item.tiles.every((value) => value === 0),
    bared: item.bared === 0,
  }));

  const timeCheck = {
    damaged: interactions.time.damaged.dug < -0.2 && interactions.time.damaged.bare > 0.9,
    woundBack: interactions.time.rewound.maxBack > 0 && interactions.time.damaged.entries > 0,
    height: Math.abs(interactions.time.final.textureHeight - interactions.time.before.textureHeight) < 1e-4,
    dug: Math.abs(interactions.time.final.dug) < 1e-6,
    bare: Math.abs(interactions.time.final.bare) < 1e-6,
    kind: Math.abs(interactions.time.final.grass - interactions.time.before.grass) < 1e-6 &&
      Math.abs(interactions.time.final.flower - interactions.time.before.flower) < 1e-6,
    tiles: interactions.time.final.tiles.every((value) => value === 0),
    idle: interactions.time.final.phase === 'idle',
  };

  const checks = {
    liveBuild: current.build.includes(expectedBuild),
    baselineBuild: baseline.build.includes(expectedBaselineBuild),
    mapConstants: current.map.x === -128 && current.map.y === -128 &&
      Math.abs(current.map.z - 1 / 256) < 1e-12 && current.map.w === 256 &&
      current.heightShape.join('x') === '512x512' && current.kindShape.join('x') === '512x512' &&
      current.state.size === 256 && current.state.cell === 1 && current.edge === 116,
    grassInstances: JSON.stringify(current.seedCounts) === JSON.stringify([110000, 110000, 300000, 420000]),
    treesUnchanged: JSON.stringify(current.trees.signature) === JSON.stringify(baseline.trees.signature) &&
      current.parts === baseline.parts && current.colliders === baseline.colliders,
    spellsUnchanged: JSON.stringify(current.spells) === JSON.stringify(baseline.spells) && current.spells.length === 19,
    unaffectedTerrain: maxOutsideDiff < 1e-6,
    terrainContinuous: terrain.finite && terrain.maxStep < 0.25 && terrain.maxSlope < 0.4 &&
      terrain.boundaryFinite && terrain.boundaryMaxStep < 0.3 && terrain.maxPathSlope < 0.12,
    c1PathDensity: c1Density.filter((row) => row.name.startsWith('trail')).every((row) => row.path > 0.75 && row.grass < 0.2),
    c1ClearingDensity: c1Density.filter((row) => row.name.startsWith('clearing')).every((row) => row.path < 0.15 && row.grass > 0.5 && row.grass < 0.9),
    walkingFollowsGround: staticWalking.every((row) => row.grounded && row.error < 0.03),
    fiveDigCases: interactions.digs.length === 5 && new Set(interactions.digs.map((row) => row.depth)).size >= 4,
    digCases: digChecks.every((row) => row.cellsPositive && row.heightChanged && row.dugNegative &&
      row.bareShown && row.mapsCoherent && row.kindCoherent && row.physicalTiles &&
      row.footGrounded && row.localHeightFinite && row.restored),
    resetRecovery: resetChecks.every((row) => Object.values(row).every(Boolean)),
    timeRecovery: Object.values(timeCheck).every(Boolean),
    tileLimit: interactions.stress.peak > 0 && interactions.stress.peak <= TILES_LIMIT &&
      interactions.stress.tiles.every((row) => row[0] <= TILES_LIMIT) &&
      interactions.stress.restored.tiles.every((value) => value === 0) &&
      interactions.stress.restored.bared === 0,
    boundaryClamp: interactions.boundary.edge === 116 &&
      interactions.boundary.eastClamp.x <= 116.01 &&
      interactions.boundary.northClamp.z >= -120.01,
    shadows: current.shadows.some((light) => light.cast && light.map[0] === 2048 && light.map[1] === 2048 &&
      light.camera.left === -120 && light.camera.right === 120 && light.camera.top === 120 &&
      light.camera.bottom === -120 && light.camera.far === 360) &&
      current.shadowMeshStats.receivers > 0 &&
      current.shadowMeshStats.largeReceivers.some((mesh) => mesh.vertices === 262144),
    finitePerformance: Number.isFinite(renderPerf.ms) && renderPerf.ms > 0,
    noRuntimeErrors: errors.length === 0,
  };
  const ok = Object.values(checks).every(Boolean);

  const report = {
    ok,
    testTarget: {
      url: currentUrl,
      build: current.build,
      baseline: baseline.build,
      tilesLimit: TILES_LIMIT,
    },
    controls: {
      maxOutsideDiff,
      outsideSamples: outsidePoints.length,
      terrain,
      c1Density,
      staticWalking,
      shadows: current.shadows,
      shadowMeshStats: current.shadowMeshStats,
      render: current.render,
    },
    digs: interactions.digs.map((item, i) => ({
      name: item.name,
      x: item.x,
      z: item.z,
      r: item.r,
      depth: item.depth,
      cells: item.cells,
      before: item.before,
      after: item.after,
      restored: item.restored,
      foot: item.foot,
      afterStep: item.afterStep,
      checks: digChecks[i],
    })),
    reset: { checks: resetChecks, data: interactions.reset },
    time: { checks: timeCheck, data: interactions.time },
    tiles: interactions.stress,
    boundary: interactions.boundary,
    performance: renderPerf,
    errors,
    checks,
  };
  console.log(JSON.stringify(report, null, 2));
  await writeFile('_c3c_c2_terrain_regression.json', `${JSON.stringify(report, null, 2)}\n`, 'utf8');
  if (!ok) process.exitCode = 1;
} finally {
  await browser.close();
  await new Promise((done) => baselineServer.close(done));
}
