// READ-ONLY C3-C design sampler. It inspects the running build and writes JSON only.
import { chromium } from 'playwright-core';
import { writeFile } from 'node:fs/promises';

const chrome = process.env.CHROME || String.raw`C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe`;
const url = process.env.C3C_URL || 'http://127.0.0.1:5550/?sandbox&capture&quality=high';
const connector = [[40, -66], [38, -69], [35, -72]];
const trail = [[35, -72], [32, -76], [29, -79]];
const clearing = [24, -80, 6.5, 4.4, 55 * Math.PI / 180];

const browser = await chromium.launch({
  executablePath: chrome,
  headless: true,
  args: ['--mute-audio', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--enable-gpu'],
});
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const pageErrors = [];
page.on('pageerror', (error) => pageErrors.push(`PAGE ${error.message}`));
page.on('console', (message) => {
  const text = message.text();
  if (message.type() === 'error' && !/Failed to load resource/i.test(text)) {
    pageErrors.push(`CONSOLE ${text.slice(0, 500)}`);
  }
});

try {
  const started = Date.now();
  const response = await page.goto(url, { waitUntil: 'load' });
  await page.waitForFunction(() => window.lab?.ready, null, { timeout: 60000 });
  const wallMs = Date.now() - started;
  const result = await page.evaluate(({ connector, trail, clearing, pageErrors }) => {
    const lab = window.lab;
    const world = lab.world;
    const streams = [[-140, 22], [-70, 12], [-34, 7], [-14, 2.5], [0, 4.5], [10, 3.5], [19, 5], [34, 1], [60, -8], [140, -24]];
    const ways = [[0, 36], [-1, 26], [-3, 16], [-1.5, 8], [0, 4.5], [1.5, -2], [0.5, -12], [3, -22], [5, -30]];
    const c1Trail = [[28, -50], [34, -59], [40, -66], [46, -73], [52, -79], [57, -84]];
    const c3bTrail = [[-26, 32.5], [-38, 33.5], [-50, 34.5], [-62, 35.5], [-72, 36.2], [-80, 36.8]];
    const c3bClear = [-83, 40, 6.5, 4.4, -Math.PI / 4];
    const c3aTrail = [[57, 12], [70, 18], [84, 24], [96, 29]];
    const c3aConnector = [[22.5, 23.6], [30, 22], [38, 20], [46, 17], [53, 14], [57, 12]];
    const c3aClear = [94, 31, 7, 4.8, -Math.PI / 6];
    const pads = [
      { name: 'keep', x: -22, z: 19.9, hx: 6.4, hz: 7.4 },
      { name: 'cottage', x: -10, z: 30.3, hx: 9.5, hz: 7.3 },
      { name: 'mill', x: 22.5, z: 20.9, hx: 3.6, hz: 4.2 },
      { name: 'abbey', x: 27, z: 42, hx: 10.6, hz: 5.6 },
    ];
    const round = (value, digits = 6) => +value.toFixed(digits);
    const radial = (x, z) => Math.hypot(x - world.home[0], z - world.home[1]);
    const distPointSegment = (x, z, a, b) => {
      const dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz;
      const t = l2 ? Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l2)) : 0;
      return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t);
    };
    const distPolyline = (x, z, line) => {
      let best = Infinity;
      for (let i = 0; i < line.length - 1; i++) best = Math.min(best, distPointSegment(x, z, line[i], line[i + 1]));
      return best;
    };
    const padDistance = (x, z, pad) => Math.hypot(
      Math.max(Math.abs(x - pad.x) - pad.hx, 0),
      Math.max(Math.abs(z - pad.z) - pad.hz, 0),
    );
    const nearestPad = (x, z) => pads
      .map((pad) => ({ name: pad.name, distance: padDistance(x, z, pad) }))
      .sort((a, b) => a.distance - b.distance)[0];
    const slopeAt = (x, z, d = 0.25) => {
      const hx = (world.ground(x + d, z) - world.ground(x - d, z)) / (2 * d);
      const hz = (world.ground(x, z + d) - world.ground(x, z - d)) / (2 * d);
      return Math.hypot(hx, hz);
    };
    const stats = (values) => {
      const sorted = [...values].sort((a, b) => a - b);
      const at = (q) => sorted[Math.min(sorted.length - 1, Math.max(0, Math.floor((sorted.length - 1) * q)))];
      return { min: at(0), p50: at(0.5), p95: at(0.95), max: at(1), range: at(1) - at(0), mean: values.reduce((sum, value) => sum + value, 0) / values.length };
    };
    const kindData = lab.air.uniforms.tKind.value.image.data;
    const kindAt = (x, z) => {
      const i = Math.max(0, Math.min(511, Math.floor((x + 128) / 256 * 512)));
      const j = Math.max(0, Math.min(511, Math.floor((z + 128) / 256 * 512)));
      return (j * 512 + i) * 4;
    };
    const trees = world.trees.filter(Boolean).map((tree) => ({
      id: tree.id,
      kind: tree.kind || 'bush',
      x: tree.x,
      z: tree.z,
      colliderRadius: world.colliders.find((collider) => collider.tree === tree)?.r ?? 0,
    }));
    const colliders = world.colliders.map((collider, index) => ({
      index,
      x: collider.x,
      z: collider.z,
      r: collider.r,
      tree: collider.tree?.id ?? null,
    }));
    const nearestTree = (x, z) => trees
      .map((tree) => ({ ...tree, surfaceDistance: Math.hypot(x - tree.x, z - tree.z) - tree.colliderRadius }))
      .sort((a, b) => a.surfaceDistance - b.surfaceDistance)[0];
    const nearestCollider = (x, z) => colliders
      .map((collider) => ({ ...collider, surfaceDistance: Math.hypot(x - collider.x, z - collider.z) - collider.r }))
      .sort((a, b) => a.surfaceDistance - b.surfaceDistance)[0];
    const ellipseQ = (x, z, [cx, cz, rx, rz, turn]) => {
      const ca = Math.cos(turn), sa = Math.sin(turn), dx = x - cx, dz = z - cz;
      const u = (ca * dx + sa * dz) / rx, v = (-sa * dx + ca * dz) / rz;
      return Math.hypot(u, v);
    };
    const ellipseDistance = (x, z, ellipse) => {
      const q = ellipseQ(x, z, ellipse);
      return Math.max(0, q - 1) * Math.max(ellipse[2], ellipse[3]);
    };
    const sampleAt = (x, z) => {
      const height = world.ground(x, z);
      const ring = [];
      for (let n = 0; n < 12; n++) {
        const angle = n / 12 * Math.PI * 2;
        ring.push(world.ground(x + Math.cos(angle) * 2.5, z + Math.sin(angle) * 2.5));
      }
      const meanRing = ring.reduce((sum, value) => sum + value, 0) / ring.length;
      return {
        x: round(x),
        z: round(z),
        height: round(height),
        slope: round(slopeAt(x, z)),
        radial: round(radial(x, z)),
        edgeMargin: round(world.edge - radial(x, z)),
        streamDistance: round(distPolyline(x, z, streams)),
        wayDistance: round(distPolyline(x, z, ways)),
        c1Distance: round(Math.min(distPolyline(x, z, c1Trail), ellipseDistance(x, z, [56, -83, 13.1, 9.8, -0.44]))),
        c3aDistance: round(Math.min(distPolyline(x, z, c3aTrail), distPolyline(x, z, c3aConnector), ellipseDistance(x, z, c3aClear))),
        c3bDistance: round(Math.min(distPolyline(x, z, c3bTrail), ellipseDistance(x, z, c3bClear))),
        pad: nearestPad(x, z),
        tree: nearestTree(x, z),
        collider: nearestCollider(x, z),
        path: round(world.pathAt(x, z)),
        grass: round(world.grassAt(x, z)),
        flower: round(kindData[kindAt(x, z) + 2] / 255),
        bare: round(kindData[kindAt(x, z)] / 255),
        walkError: round(Math.abs(world.walk(x, z, height) - height)),
        localProminence: round(height - meanRing),
        localDepression: round(meanRing - height),
      };
    };
    const sampleLine = (line) => {
      const rows = [];
      let length = 0;
      for (let i = 0; i < line.length - 1; i++) {
        const a = line[i], b = line[i + 1];
        const segmentLength = Math.hypot(b[0] - a[0], b[1] - a[1]);
        const steps = Math.max(1, Math.ceil(segmentLength / 0.5));
        for (let k = i === 0 ? 0 : 1; k <= steps; k++) {
          const t = k / steps;
          rows.push(sampleAt(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t));
        }
        length += segmentLength;
      }
      const steps = rows.slice(1).map((row, index) => {
        const previous = rows[index];
        const distance = Math.hypot(row.x - previous.x, row.z - previous.z);
        return distance ? Math.abs(row.height - previous.height) / distance : 0;
      });
      return {
        length: round(length),
        samples: rows.length,
        rows,
        summary: {
          heightMin: round(Math.min(...rows.map((row) => row.height))),
          heightMax: round(Math.max(...rows.map((row) => row.height))),
          netRise: round(rows.at(-1).height - rows[0].height),
          slopeMean: round(rows.reduce((sum, row) => sum + row.slope, 0) / rows.length),
          slopeP95: round(stats(rows.map((row) => row.slope)).p95),
          slopeMax: round(Math.max(...rows.map((row) => row.slope))),
          pathStepMax: round(Math.max(...steps)),
          edgeMarginMin: round(Math.min(...rows.map((row) => row.edgeMargin))),
          streamDistanceMin: round(Math.min(...rows.map((row) => row.streamDistance))),
          c1DistanceMin: round(Math.min(...rows.map((row) => row.c1Distance))),
          c3aDistanceMin: round(Math.min(...rows.map((row) => row.c3aDistance))),
          c3bDistanceMin: round(Math.min(...rows.map((row) => row.c3bDistance))),
          treeClearanceMin: round(Math.min(...rows.map((row) => row.tree.surfaceDistance))),
          colliderClearanceMin: round(Math.min(...rows.map((row) => row.collider.surfaceDistance))),
          padClearanceMin: round(Math.min(...rows.map((row) => row.pad.distance))),
          pathMax: round(Math.max(...rows.map((row) => row.path))),
          grassMin: round(Math.min(...rows.map((row) => row.grass))),
          flowerMean: round(rows.reduce((sum, row) => sum + row.flower, 0) / rows.length),
          bareMax: round(Math.max(...rows.map((row) => row.bare))),
          prominenceMax: round(Math.max(...rows.map((row) => row.localProminence))),
          depressionMax: round(Math.max(...rows.map((row) => row.localDepression))),
          walkMismatchMax: round(Math.max(...rows.map((row) => row.walkError))),
        },
      };
    };
    const connectorSamples = sampleLine(connector);
    const trailSamples = sampleLine(trail);
    const routeRows = [...connectorSamples.rows, ...trailSamples.rows.slice(1)];
    const routeSteps = routeRows.slice(1).map((row, index) => {
      const previous = routeRows[index];
      const distance = Math.hypot(row.x - previous.x, row.z - previous.z);
      return distance ? Math.abs(row.height - previous.height) / distance : 0;
    });
    const [cx, cz, rx, rz, turn] = clearing;
    const ca = Math.cos(turn), sa = Math.sin(turn);
    const core = [];
    for (let j = -5; j <= 5; j++) for (let i = -5; i <= 5; i++) {
      const u = i / 5, v = j / 5;
      if (u * u + v * v > 1.0001) continue;
      const px = u * rx, pz = v * rz;
      core.push(sampleAt(cx + ca * px - sa * pz, cz + sa * px + ca * pz));
    }
    const heights = core.map((row) => row.height);
    const meanHeight = heights.reduce((sum, value) => sum + value, 0) / heights.length;
    let sxx = 0, szz = 0, sxz = 0, sxh = 0, szh = 0;
    for (const row of core) {
      const dx = row.x - cx, dz = row.z - cz, dh = row.height - meanHeight;
      sxx += dx * dx; szz += dz * dz; sxz += dx * dz; sxh += dx * dh; szh += dz * dh;
    }
    const det = sxx * szz - sxz * sxz;
    const bx = det ? (szz * sxh - sxz * szh) / det : 0;
    const bz = det ? (sxx * szh - sxz * sxh) / det : 0;
    const residuals = core.map((row) => row.height - (meanHeight + bx * (row.x - cx) + bz * (row.z - cz)));
    const endQ = ellipseQ(routeRows.at(-1).x, routeRows.at(-1).z, clearing);
    return {
      build: document.querySelector('#ver')?.textContent ?? '',
      url: location.href,
      connector,
      trail,
      clearing,
      route: {
        length: round(connectorSamples.length + trailSamples.length),
        connectorLength: connectorSamples.length,
        trailLength: trailSamples.length,
        samples: routeRows.length,
        heightMin: round(Math.min(...routeRows.map((row) => row.height))),
        heightMax: round(Math.max(...routeRows.map((row) => row.height))),
        netRise: round(routeRows.at(-1).height - routeRows[0].height),
        slopeMean: round(routeRows.reduce((sum, row) => sum + row.slope, 0) / routeRows.length),
        slopeP95: round(stats(routeRows.map((row) => row.slope)).p95),
        slopeMax: round(Math.max(...routeRows.map((row) => row.slope))),
        pathStepMax: round(Math.max(...routeSteps)),
        edgeMarginMin: round(Math.min(...routeRows.map((row) => row.edgeMargin))),
        streamDistanceMin: round(Math.min(...routeRows.map((row) => row.streamDistance))),
        wayDistanceMin: round(Math.min(...routeRows.map((row) => row.wayDistance))),
        c1DistanceMin: round(Math.min(...routeRows.map((row) => row.c1Distance))),
        c3aDistanceMin: round(Math.min(...routeRows.map((row) => row.c3aDistance))),
        c3bDistanceMin: round(Math.min(...routeRows.map((row) => row.c3bDistance))),
        treeClearanceMin: round(Math.min(...routeRows.map((row) => row.tree.surfaceDistance))),
        colliderClearanceMin: round(Math.min(...routeRows.map((row) => row.collider.surfaceDistance))),
        padClearanceMin: round(Math.min(...routeRows.map((row) => row.pad.distance))),
        prominenceMax: round(Math.max(...routeRows.map((row) => row.localProminence))),
        depressionMax: round(Math.max(...routeRows.map((row) => row.localDepression))),
        walkMismatchMax: round(Math.max(...routeRows.map((row) => row.walkError))),
      },
      connectorSamples,
      trailSamples,
      routeSamples: routeRows,
      clearingMetrics: {
        samples: core.length,
        heightMean: round(meanHeight),
        heightRange: round(Math.max(...heights) - Math.min(...heights)),
        slopeMean: round(core.reduce((sum, row) => sum + row.slope, 0) / core.length),
        slopeP95: round(stats(core.map((row) => row.slope)).p95),
        slopeMax: round(Math.max(...core.map((row) => row.slope))),
        planeResidualRms: round(Math.sqrt(residuals.reduce((sum, value) => sum + value * value, 0) / residuals.length)),
        planeResidualMax: round(Math.max(...residuals.map(Math.abs))),
        radialMax: round(Math.max(...core.map((row) => row.radial))),
        edgeMargin: round(Math.min(...core.map((row) => row.edgeMargin))),
        streamDistanceMin: round(Math.min(...core.map((row) => row.streamDistance))),
        wayDistanceMin: round(Math.min(...core.map((row) => row.wayDistance))),
        c1DistanceMin: round(Math.min(...core.map((row) => row.c1Distance))),
        c3aDistanceMin: round(Math.min(...core.map((row) => row.c3aDistance))),
        c3bDistanceMin: round(Math.min(...core.map((row) => row.c3bDistance))),
        treeClearanceMin: round(Math.min(...core.map((row) => row.tree.surfaceDistance))),
        colliderClearanceMin: round(Math.min(...core.map((row) => row.collider.surfaceDistance))),
        padClearanceMin: round(Math.min(...core.map((row) => row.pad.distance))),
        prominenceMax: round(Math.max(...core.map((row) => row.localProminence))),
        depressionMax: round(Math.max(...core.map((row) => row.localDepression))),
        walkMismatchMax: round(Math.max(...core.map((row) => row.walkError))),
        pathMax: round(Math.max(...core.map((row) => row.path))),
        grassMean: round(core.reduce((sum, row) => sum + row.grass, 0) / core.length),
        flowerMean: round(core.reduce((sum, row) => sum + row.flower, 0) / core.length),
        bareMax: round(Math.max(...core.map((row) => row.bare))),
        endEdgeQ: round(endQ),
      },
      world: {
        trees: trees.length,
        entityTrees: trees.filter((tree) => tree.kind !== 'bush').length,
        bushes: trees.filter((tree) => tree.kind === 'bush').length,
        parts: world.parts.length,
        colliders: world.colliders.length,
        tiles: [...lab.ruin.tiles],
      },
      errors: [...lab.errors],
      pageErrors,
    };
  }, { connector, trail, clearing, pageErrors });

  const finalErrors = await page.evaluate(() => [...window.lab.errors]);
  const report = {
    ok: response?.status() === 200 && result.build.includes('C5KyJOD8') && result.errors.length === 0 && pageErrors.length === 0 && finalErrors.length === 0,
    target: { httpStatus: response?.status(), build: result.build, url: result.url },
    init: { wallMs, timings: await page.evaluate(() => ({ ...window.lab.timings })) },
    ...result,
    errors: [...new Set([...result.errors, ...pageErrors, ...finalErrors])],
  };
  await writeFile('_c3c_metrics.json', `${JSON.stringify(report, null, 2)}\n`, 'utf8');
  console.log(JSON.stringify({
    ok: report.ok,
    build: report.target.build,
    route: report.route,
    clearing: report.clearingMetrics,
    world: report.world,
    errors: report.errors,
  }, null, 2));
} finally {
  await browser.close();
}
