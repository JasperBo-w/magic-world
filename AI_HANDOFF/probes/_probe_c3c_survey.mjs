// READ-ONLY C3-C expansion survey. This file is evidence only.
// It reads the running build through window.lab and never calls dig, gash, bare, or any reset/mutation path.
import { chromium } from 'playwright-core';
import { writeFile } from 'node:fs/promises';

const chrome = process.env.CHROME || String.raw`C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe`;
const url = process.env.C3C_URL || 'http://127.0.0.1:5550/?sandbox&capture&quality=high';
const preferredId = process.env.C3C_PREFERRED || '';

const candidates = [
  {
    id: 'north-from-c3b',
    label: 'C3-B 北向林缘缓脊',
    anchor: 'C3-B 观景空地',
    connector: [[-83, 40], [-80, 36.8], [-76, 42.5]],
    route: [[-80, 36.8], [-76, 42.5], [-72, 48.5], [-67, 53.5], [-60, 55.5], [-54, 59]],
    clearing: [-49, 63, 6.5, 4.4, -0.20],
  },
  {
    id: 'north-from-c3b-high',
    label: 'C3-B 北向高草坡',
    anchor: 'C3-B 观景空地',
    connector: [[-83, 40], [-81, 38.5], [-80, 36.8]],
    route: [[-80, 36.8], [-77, 43], [-73, 49], [-69, 56], [-65, 63], [-61, 69]],
    clearing: [-56, 74, 6.5, 4.4, -0.35],
  },
  {
    id: 'east-from-c3a',
    label: 'C3-A 东北松林坡',
    anchor: 'C3-A 观景空地',
    connector: [[94, 31], [96, 29], [97, 35]],
    route: [[96, 29], [97, 35], [98, 42], [95, 49], [91, 55], [85, 60], [79, 63]],
    clearing: [75, 67, 6.5, 4.4, -0.30],
  },
  {
    id: 'east-from-c3a-inner',
    label: 'C3-A 内侧松林坡',
    anchor: 'C3-A 观景空地',
    connector: [[94, 31], [96, 29], [95, 35]],
    route: [[96, 29], [95, 35], [94, 42], [91, 49], [86, 55], [80, 59]],
    clearing: [75, 63, 6.5, 4.4, 0.15],
  },
  {
    id: 'south-from-c1',
    label: 'C1 西南缓坡草甸',
    anchor: 'C1 观景空地',
    connector: [[56, -83], [57, -84], [52, -87]],
    route: [[57, -84], [52, -87], [46, -90], [39, -91], [32, -89], [27, -84], [23, -78]],
    clearing: [19, -72, 6.5, 4.4, 0.35],
  },
  {
    id: 'south-from-c1-direct',
    label: 'C1 空地西缘缓降草甸',
    anchor: 'C1 观景空地',
    connector: [[56, -83], [50, -82.5], [44, -82]],
    route: [[44, -82], [38, -81], [32, -80], [27, -79], [23, -77], [18, -74]],
    clearing: [14, -71, 6.5, 4.4, 0.35],
  },
  {
    id: 'south-from-c1-west',
    label: 'C1 空地西北缓降草甸',
    anchor: 'C1 观景空地',
    connector: [[56, -83], [49, -81.5], [43, -80]],
    route: [[43, -80], [37, -79], [31, -78], [26, -76], [21, -73], [17, -70]],
    clearing: [13, -67, 6.5, 4.4, 0.35],
  },
  {
    id: 'c1-path-southwest-a',
    label: 'C1 主步道西南内收线',
    anchor: 'C1 主步道',
    connector: [[40, -66], [38.5, -68.5], [36, -71]],
    route: [[36, -71], [33, -74], [30, -77], [26, -79], [22, -78], [18, -74]],
    clearing: [14, -71, 6.5, 4.4, 0.35],
  },
  {
    id: 'c1-path-southwest-b',
    label: 'C1 主步道西南弧线',
    anchor: 'C1 主步道',
    connector: [[40, -66], [38, -69], [35, -72]],
    route: [[35, -72], [32, -76], [29, -79], [25, -80], [22, -78], [20, -75]],
    clearing: [23, -78, 6.5, 4.4, 0.35],
  },
  {
    id: 'c1-path-southwest-b-near',
    label: 'C1 主步道西南近段弧线',
    anchor: 'C1 主步道',
    connector: [[40, -66], [38, -69], [35, -72]],
    route: [[35, -72], [32, -76], [29, -79], [26, -80], [23, -78], [22, -76]],
    clearing: [23, -77, 6.5, 4.4, 0.35],
  },
  {
    id: 'c1-path-west-edge',
    label: 'C1 主步道西向草甸边缘线',
    anchor: 'C1 主步道',
    connector: [[46, -73], [44, -75], [42, -76]],
    route: [[42, -76], [39, -77.5], [36, -78.5], [33, -79], [30, -79.5], [27.5, -77]],
    clearing: [24, -80, 6.5, 4.4, -0.7853981633974483],
  },
  {
    id: 'c1-path-southwest-c',
    label: 'C1 主步道西南平缓弧',
    anchor: 'C1 主步道',
    connector: [[46, -73], [43, -75], [40, -76.5]],
    route: [[40, -76.5], [36, -78], [31, -79], [26, -78], [21, -75], [17, -71]],
    clearing: [13, -68, 6.5, 4.4, 0.35],
  },
  {
    id: 'southeast-from-c1',
    label: 'C1 东南外缘坡肩',
    anchor: 'C1 观景空地',
    connector: [[56, -83], [57, -84], [62, -84]],
    route: [[57, -84], [62, -84], [69, -82], [76, -78], [82, -72], [86, -65]],
    clearing: [90, -59, 6.5, 4.4, 0.55],
  },
];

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
  const timings = await page.evaluate(() => ({ ...window.lab.timings }));

  const survey = await page.evaluate(({ candidates, pageErrors, preferredId }) => {
    const lab = window.lab;
    const world = lab.world;
    const streams = [[-140, 22], [-70, 12], [-34, 7], [-14, 2.5], [0, 4.5], [10, 3.5], [19, 5], [34, 1], [60, -8], [140, -24]];
    const ways = [[0, 36], [-1, 26], [-3, 16], [-1.5, 8], [0, 4.5], [1.5, -2], [0.5, -12], [3, -22], [5, -30]];
    const lanes = [
      [[-0.8, 31], [-5, 32.6], [-10.6, 33.1]],
      [[-10.6, 33.3], [-17, 31.4], [-21.6, 28], [-22, 20.6]],
      [[-0.7, 29], [8, 30], [16, 27], [22.5, 23.6]],
      [[0, 36], [8, 40], [17.6, 42]],
    ];
    const c1Trail = [[28, -50], [34, -59], [40, -66], [46, -73], [52, -79], [57, -84]];
    const c1Clear = [56, -83, 13.1, 9.8, -0.44];
    const c3aTrail = [[57, 12], [70, 18], [84, 24], [96, 29]];
    const c3aConnector = [[22.5, 23.6], [30, 22], [38, 20], [46, 17], [53, 14], [57, 12]];
    const c3aClear = [94, 31, 7, 4.8, -Math.PI / 6];
    const c3bTrail = [[-26, 32.5], [-38, 33.5], [-50, 34.5], [-62, 35.5], [-72, 36.2], [-80, 36.8]];
    const c3bConnector = [[-18, 31.4], [-22, 32], [-26, 32.5]];
    const c3bClear = [-83, 40, 6.5, 4.4, -Math.PI / 4];
    const pads = [
      { name: 'keep', x: -22, z: 19.9, hx: 6.4, hz: 7.4, fall: 4.5 },
      { name: 'cottage', x: -10, z: 30.3, hx: 9.5, hz: 7.3, fall: 5 },
      { name: 'mill', x: 22.5, z: 20.9, hx: 3.6, hz: 4.2, fall: 4 },
      { name: 'abbey', x: 27, z: 42, hx: 10.6, hz: 5.6, fall: 5 },
    ];
    const yards = [[-16, 32.7, -8, 35.3], [-26.4, 20.5, -17.6, 25.4], [20.6, 22.6, 24.4, 24.4]];
    const gardens = [[-7.5, 34, -2.6, 36.9]];

    const round = (value, digits = 4) => +value.toFixed(digits);
    const radial = (x, z) => Math.hypot(x - world.home[0], z - world.home[1]);
    const angleDegrees = (slope) => Math.atan(slope) * 180 / Math.PI;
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
    const distLines = (x, z, lines) => Math.min(...lines.map((line) => distPolyline(x, z, line)));
    const padDistance = (x, z, pad) => Math.hypot(
      Math.max(Math.abs(x - pad.x) - pad.hx, 0),
      Math.max(Math.abs(z - pad.z) - pad.hz, 0),
    );
    const nearestPad = (x, z) => pads
      .map((pad) => ({ name: pad.name, distance: padDistance(x, z, pad) }))
      .sort((a, b) => a.distance - b.distance)[0];
    const insideRect = (x, z, [x0, z0, x1, z1]) => x >= x0 && x <= x1 && z >= z0 && z <= z1;
    const slopeAt = (x, z, d = 0.5) => {
      const hx = (world.ground(x + d, z) - world.ground(x - d, z)) / (2 * d);
      const hz = (world.ground(x, z + d) - world.ground(x, z - d)) / (2 * d);
      return { hx, hz, slope: Math.hypot(hx, hz), aspect: (Math.atan2(-hx, -hz) * 180 / Math.PI + 360) % 360 };
    };
    const stats = (values) => {
      const sorted = [...values].sort((a, b) => a - b);
      const at = (q) => sorted[Math.min(sorted.length - 1, Math.max(0, Math.floor((sorted.length - 1) * q)))];
      return {
        min: at(0),
        p50: at(0.5),
        p95: at(0.95),
        max: at(1),
        range: at(1) - at(0),
        mean: values.reduce((sum, value) => sum + value, 0) / values.length,
      };
    };
    const kindData = lab.air.uniforms.tKind.value.image.data;
    const heightData = lab.air.uniforms.tHeight.value.image.data;
    const atMap = (x, z, n) => {
      const i = Math.max(0, Math.min(n - 1, Math.floor((x + 128) / 256 * n)));
      const j = Math.max(0, Math.min(n - 1, Math.floor((z + 128) / 256 * n)));
      return (j * n + i) * 4;
    };
    const kindAt = (x, z) => atMap(x, z, 512);
    const flowerAt = (x, z) => kindData[kindAt(x, z) + 2] / 255;
    const bareAt = (x, z) => kindData[kindAt(x, z)] / 255;
    const halfFloat = (bits) => {
      const sign = bits & 0x8000 ? -1 : 1;
      const exponent = (bits >> 10) & 0x1f;
      const fraction = bits & 0x03ff;
      if (exponent === 0) return sign * 2 ** -14 * (fraction / 1024);
      if (exponent === 31) return fraction ? NaN : sign * Infinity;
      return sign * 2 ** (exponent - 15) * (1 + fraction / 1024);
    };
    const texHeightAt = (x, z) => halfFloat(heightData[atMap(x, z, 512)]);

    const treeRows = world.trees.filter(Boolean).map((tree) => ({
      id: tree.id,
      kind: tree.kind || 'bush',
      x: tree.x,
      z: tree.z,
      radial: radial(tree.x, tree.z),
      colliderRadius: world.colliders.find((collider) => collider.tree === tree)?.r ?? 0,
    })).sort((a, b) => a.id - b.id);
    const colliderRows = world.colliders.map((collider, index) => ({
      index,
      x: collider.x,
      z: collider.z,
      r: collider.r,
      tree: collider.tree?.id ?? null,
      kind: collider.tree?.kind ?? (collider.r >= 1.2 ? 'rock-or-stone' : 'rock'),
    }));
    const nearestTree = (x, z) => treeRows
      .map((tree) => ({ ...tree, surfaceDistance: Math.hypot(x - tree.x, z - tree.z) - tree.colliderRadius }))
      .sort((a, b) => a.surfaceDistance - b.surfaceDistance)[0];
    const nearestCollider = (x, z) => colliderRows
      .map((collider) => ({ ...collider, surfaceDistance: Math.hypot(x - collider.x, z - collider.z) - collider.r }))
      .sort((a, b) => a.surfaceDistance - b.surfaceDistance)[0];
    const ellipseDistance = (x, z, [cx, cz, rx, rz, turn]) => {
      const ca = Math.cos(turn), sa = Math.sin(turn), dx = x - cx, dz = z - cz;
      const u = (ca * dx + sa * dz) / rx, v = (-sa * dx + ca * dz) / rz;
      return { q: Math.hypot(u, v), inside: u * u + v * v <= 1 };
    };

    const siteData = (x, z) => {
      const slope = slopeAt(x, z);
      const y = world.ground(x, z);
      return {
        x,
        z,
        height: y,
        textureHeight: texHeightAt(x, z),
        slope: slope.slope,
        slopeDegrees: angleDegrees(slope.slope),
        aspect: slope.aspect,
        radial: radial(x, z),
        edgeMargin: world.edge - radial(x, z),
        streamDistance: distPolyline(x, z, streams),
        pondSurfaceDistance: Math.hypot(x - 19, z - 5) - 7.5,
        wayDistance: distPolyline(x, z, ways),
        laneDistance: distLines(x, z, lanes),
        c1Distance: Math.min(distPolyline(x, z, c1Trail), Math.max(0, ellipseDistance(x, z, c1Clear).q - 1) * Math.max(c1Clear[2], c1Clear[3])),
        c3aDistance: Math.min(distPolyline(x, z, c3aTrail), distPolyline(x, z, c3aConnector), Math.max(0, ellipseDistance(x, z, c3aClear).q - 1) * Math.max(c3aClear[2], c3aClear[3])),
        c3bDistance: Math.min(distPolyline(x, z, c3bTrail), distPolyline(x, z, c3bConnector), Math.max(0, ellipseDistance(x, z, c3bClear).q - 1) * Math.max(c3bClear[2], c3bClear[3])),
        nearestPad: nearestPad(x, z),
        nearestTree: nearestTree(x, z),
        nearestCollider: nearestCollider(x, z),
        yard: yards.some((rect) => insideRect(x, z, rect)),
        garden: gardens.some((rect) => insideRect(x, z, rect)),
        path: world.pathAt(x, z),
        grass: world.grassAt(x, z),
        flower: flowerAt(x, z),
        bare: bareAt(x, z),
        walk: world.walk(x, z, y),
      };
    };

    const sampleLine = (line, spacing = 1) => {
      const rows = [];
      let length = 0;
      for (let i = 0; i < line.length - 1; i++) {
        const a = line[i], b = line[i + 1];
        const segmentLength = Math.hypot(b[0] - a[0], b[1] - a[1]);
        const steps = Math.max(1, Math.ceil(segmentLength / spacing));
        for (let k = i === 0 ? 0 : 1; k <= steps; k++) {
          const t = k / steps;
          const x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t;
          const site = siteData(x, z);
          const ring = [];
          for (let n = 0; n < 12; n++) {
            const angle = n / 12 * Math.PI * 2;
            ring.push(world.ground(x + Math.cos(angle) * 2.5, z + Math.sin(angle) * 2.5));
          }
          const meanRing = ring.reduce((sum, value) => sum + value, 0) / ring.length;
          rows.push({
            segment: i,
            ...site,
            distanceAlong: length + segmentLength * t,
            localProminence: site.height - meanRing,
            localDepression: meanRing - site.height,
          });
        }
        length += segmentLength;
      }
      const slopes = rows.map((row) => row.slope);
      const pathSteps = rows.slice(1).map((row, index) => {
        const a = rows[index], b = row;
        const distance = Math.hypot(b.x - a.x, b.z - a.z);
        return distance ? Math.abs(b.height - a.height) / distance : 0;
      });
      return {
        rows,
        summary: {
          length,
          samples: rows.length,
          heightMin: Math.min(...rows.map((row) => row.height)),
          heightMax: Math.max(...rows.map((row) => row.height)),
          netRise: rows.at(-1).height - rows[0].height,
          totalClimb: rows.slice(1).reduce((sum, row, index) => sum + Math.max(0, row.height - rows[index].height), 0),
          totalDescent: rows.slice(1).reduce((sum, row, index) => sum + Math.max(0, rows[index].height - row.height), 0),
          slopeMean: slopes.reduce((sum, value) => sum + value, 0) / slopes.length,
          slopeP95: stats(slopes).p95,
          slopeMax: Math.max(...slopes),
          slopeMaxDegrees: Math.max(...rows.map((row) => row.slopeDegrees)),
          pathStepMax: Math.max(...pathSteps),
          pathStepMaxDegrees: angleDegrees(Math.max(...pathSteps)),
          radialMax: Math.max(...rows.map((row) => row.radial)),
          edgeMarginMin: Math.min(...rows.map((row) => row.edgeMargin)),
          streamDistanceMin: Math.min(...rows.map((row) => row.streamDistance)),
          pondSurfaceDistanceMin: Math.min(...rows.map((row) => row.pondSurfaceDistance)),
          wayDistanceMin: Math.min(...rows.map((row) => row.wayDistance)),
          laneDistanceMin: Math.min(...rows.map((row) => row.laneDistance)),
          c1DistanceMin: Math.min(...rows.map((row) => row.c1Distance)),
          c3aDistanceMin: Math.min(...rows.map((row) => row.c3aDistance)),
          c3bDistanceMin: Math.min(...rows.map((row) => row.c3bDistance)),
          treeClearanceMin: Math.min(...rows.map((row) => row.nearestTree.surfaceDistance)),
          colliderClearanceMin: Math.min(...rows.map((row) => row.nearestCollider.surfaceDistance)),
          padClearanceMin: Math.min(...rows.map((row) => row.nearestPad.distance)),
          pathMax: Math.max(...rows.map((row) => row.path)),
          grassMin: Math.min(...rows.map((row) => row.grass)),
          grassMean: rows.reduce((sum, row) => sum + row.grass, 0) / rows.length,
          flowerMean: rows.reduce((sum, row) => sum + row.flower, 0) / rows.length,
          bareMax: Math.max(...rows.map((row) => row.bare)),
          prominenceMax: Math.max(...rows.map((row) => row.localProminence)),
          depressionMax: Math.max(...rows.map((row) => row.localDepression)),
          walkMismatchMax: Math.max(...rows.map((row) => Math.abs(row.walk - row.height))),
          textureHeightErrorMax: Math.max(...rows.map((row) => Math.abs(row.textureHeight - row.height))),
        },
      };
    };

    const ellipsePoint = (cx, cz, rx, rz, turn, u, v) => {
      const ca = Math.cos(turn), sa = Math.sin(turn), px = u * rx, pz = v * rz;
      return [cx + ca * px - sa * pz, cz + sa * px + ca * pz];
    };
    const evaluateClearing = (cx, cz, rx, rz, turn, seedCenter) => {
      const samples = [];
      for (let j = -5; j <= 5; j++) for (let i = -5; i <= 5; i++) {
        const u = i / 5, v = j / 5;
        if (u * u + v * v > 1.0001) continue;
        const [x, z] = ellipsePoint(cx, cz, rx, rz, turn, u, v);
        samples.push(siteData(x, z));
      }
      const slopes = samples.map((sample) => sample.slope);
      const heights = samples.map((sample) => sample.height);
      const meanHeight = heights.reduce((sum, value) => sum + value, 0) / heights.length;
      let sxx = 0, szz = 0, sxz = 0, sxh = 0, szh = 0;
      for (const sample of samples) {
        const dx = sample.x - cx, dz = sample.z - cz, dh = sample.height - meanHeight;
        sxx += dx * dx;
        szz += dz * dz;
        sxz += dx * dz;
        sxh += dx * dh;
        szh += dz * dh;
      }
      const det = sxx * szz - sxz * sxz;
      const bx = det ? (szz * sxh - sxz * szh) / det : 0;
      const bz = det ? (sxx * szh - sxz * sxh) / det : 0;
      const residuals = samples.map((sample) => sample.height - (meanHeight + bx * (sample.x - cx) + bz * (sample.z - cz)));
      const planeResidualRms = Math.sqrt(residuals.reduce((sum, value) => sum + value * value, 0) / residuals.length);
      const planeResidualMax = Math.max(...residuals.map(Math.abs));
      const edgeMargin = Math.min(...samples.map((sample) => sample.edgeMargin));
      const treeClearance = Math.min(...samples.map((sample) => sample.nearestTree.surfaceDistance));
      const streamClearance = Math.min(...samples.map((sample) => sample.streamDistance));
      const padClearance = Math.min(...samples.map((sample) => sample.nearestPad.distance));
      const centerGap = Math.hypot(cx - seedCenter[0], cz - seedCenter[1]);
      const slopeMean = slopes.reduce((sum, value) => sum + value, 0) / slopes.length;
      const score =
        slopeMean * 90 + stats(slopes).p95 * 50 + stats(slopes).max * 20 +
        planeResidualRms * 2.4 + planeResidualMax * 0.45 + centerGap * 0.06 +
        Math.max(0, 12 - edgeMargin) * 1.5 +
        Math.max(0, 3.5 - treeClearance) * 2.2 +
        Math.max(0, 8 - streamClearance) * 2 +
        Math.max(0, 3 - padClearance) * 3;
      return {
        center: [cx, cz],
        radii: [rx, rz],
        turn,
        score,
        sampleCount: samples.length,
        heightMean: meanHeight,
        heightRange: Math.max(...heights) - Math.min(...heights),
        slopeMean,
        slopeP95: stats(slopes).p95,
        slopeMax: stats(slopes).max,
        slopeMeanDegrees: angleDegrees(slopeMean),
        planeResidualRms,
        planeResidualMax,
        radialMax: Math.max(...samples.map((sample) => sample.radial)),
        edgeMargin,
        streamDistanceMin: streamClearance,
        pondSurfaceDistanceMin: Math.min(...samples.map((sample) => sample.pondSurfaceDistance)),
        wayDistanceMin: Math.min(...samples.map((sample) => sample.wayDistance)),
        laneDistanceMin: Math.min(...samples.map((sample) => sample.laneDistance)),
        c1DistanceMin: Math.min(...samples.map((sample) => sample.c1Distance)),
        c3aDistanceMin: Math.min(...samples.map((sample) => sample.c3aDistance)),
        c3bDistanceMin: Math.min(...samples.map((sample) => sample.c3bDistance)),
        treeClearanceMin: treeClearance,
        colliderClearanceMin: Math.min(...samples.map((sample) => sample.nearestCollider.surfaceDistance)),
        padClearanceMin: padClearance,
        pathMax: Math.max(...samples.map((sample) => sample.path)),
        grassMean: samples.reduce((sum, sample) => sum + sample.grass, 0) / samples.length,
        flowerMean: samples.reduce((sum, sample) => sum + sample.flower, 0) / samples.length,
        bareMax: Math.max(...samples.map((sample) => sample.bare)),
        prominenceMax: Math.max(...samples.map((sample) => sample.height - (world.ground(sample.x + 3, sample.z) + world.ground(sample.x - 3, sample.z) + world.ground(sample.x, sample.z + 3) + world.ground(sample.x, sample.z - 3)) / 4)),
        depressionMax: Math.max(...samples.map((sample) => (world.ground(sample.x + 3, sample.z) + world.ground(sample.x - 3, sample.z) + world.ground(sample.x, sample.z + 3) + world.ground(sample.x, sample.z - 3)) / 4 - sample.height)),
        walkMismatchMax: Math.max(...samples.map((sample) => Math.abs(sample.walk - sample.height))),
      };
    };

    const existingLines = [...lanes, ways, c1Trail, c3aTrail, c3aConnector, c3bTrail, c3bConnector];
    const evaluated = candidates.map((candidate) => {
      const route = sampleLine(candidate.route, 1);
      const connector = sampleLine(candidate.connector, 0.5);
      const [cx, cz] = candidate.clearing;
      const clearingCandidates = [];
      for (let x = cx - 5; x <= cx + 5; x += 1) for (let z = cz - 5; z <= cz + 5; z += 1) {
        for (const [rx, rz] of [[6.5, 4.4], [7.2, 4.8], [8, 5.2]]) {
          for (const turn of [-45, -30, -15, 0, 15, 30, 45]) {
            clearingCandidates.push(evaluateClearing(x, z, rx, rz, turn * Math.PI / 180, [cx, cz]));
          }
        }
      }
      clearingCandidates.sort((a, b) => a.score - b.score);
      const best = clearingCandidates[0];
      const routeEnd = candidate.route.at(-1);
      const clearingRouteGap = Math.min(...route.rows.map((row) => Math.hypot(row.x - best.center[0], row.z - best.center[1])));
      const connectionGap = Math.min(...connector.rows.map((row) => {
        let bestDistance = Infinity;
        for (const line of existingLines) bestDistance = Math.min(bestDistance, distPolyline(row.x, row.z, line));
        return bestDistance;
      }));
      const score =
        route.summary.slopeMean * 75 + route.summary.slopeP95 * 34 + route.summary.slopeMax * 35 +
        connector.summary.slopeMean * 28 + connector.summary.slopeMax * 18 +
        best.score +
        Math.max(0, 3.5 - route.summary.treeClearanceMin) * 8 +
        Math.max(0, 8 - route.summary.streamDistanceMin) * 4 +
        Math.max(0, 3 - route.summary.padClearanceMin) * 5 +
        Math.max(0, 12 - route.summary.edgeMarginMin) * 3 +
        Math.max(0, 2.5 - connector.summary.treeClearanceMin) * 5 +
        clearingRouteGap * 0.35;
      return {
        ...candidate,
        routeSummary: route.summary,
        routeSamples: route.rows,
        connectorSummary: connector.summary,
        connectorSamples: connector.rows,
        recommendedClearing: best,
        clearingAlternatives: clearingCandidates.slice(1, 7),
        clearingRouteGap,
        connectionGap,
        combinedScore: score,
      };
    }).sort((a, b) => a.combinedScore - b.combinedScore);

    const selected = evaluated.find((candidate) => candidate.id === preferredId) ?? evaluated[0];
    const center = selected.recommendedClearing.center;
    const scan = (() => {
      const cx = center[0], cz = center[1];
      let finite = true, maxStep = 0, maxSlope = 0, maxPit = 0, maxBump = 0;
      let previousRow = [];
      const heights = [];
      for (let z = cz - 14; z <= cz + 14; z += 0.5) {
        const row = [];
        for (let x = cx - 18; x <= cx + 18; x += 0.5) {
          const h = world.ground(x, z);
          row.push(h);
          heights.push(h);
          if (!Number.isFinite(h)) finite = false;
          if (row.length > 1) {
            const step = Math.abs(h - row[row.length - 2]);
            maxStep = Math.max(maxStep, step);
            maxSlope = Math.max(maxSlope, step / 0.5);
          }
          if (previousRow.length) {
            const step = Math.abs(h - previousRow[row.length - 1]);
            maxStep = Math.max(maxStep, step);
            maxSlope = Math.max(maxSlope, step / 0.5);
          }
          const meanRing = (world.ground(x + 2.5, z) + world.ground(x - 2.5, z) + world.ground(x, z + 2.5) + world.ground(x, z - 2.5)) / 4;
          maxPit = Math.max(maxPit, meanRing - h);
          maxBump = Math.max(maxBump, h - meanRing);
        }
        previousRow = row;
      }
      return {
        bounds: [[cx - 18, cz - 14], [cx + 18, cz + 14]],
        finite,
        height: stats(heights),
        maxStepAtHalfMetre: maxStep,
        maxSlope,
        maxSlopeDegrees: angleDegrees(maxSlope),
        maxDepression: maxPit,
        maxProminence: maxBump,
      };
    })();

    const seedCounts = [];
    const shadows = [];
    let terrainMesh = null;
    lab.scene.traverse((object) => {
      if (object.geometry?.getAttribute?.('seed') && object.geometry.instanceCount) seedCounts.push(object.geometry.instanceCount);
      if (object.isDirectionalLight && object.castShadow) shadows.push({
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
      if (!terrainMesh && object.isMesh && object.geometry?.attributes?.position?.count === 262144) terrainMesh = {
        vertices: object.geometry.attributes.position.count,
        receiveShadow: object.receiveShadow,
        castShadow: object.castShadow,
      };
    });

    return {
      build: document.querySelector('#ver')?.textContent ?? '',
      url: location.href,
      quality: document.body.dataset.quality ?? '',
      map: {
        x0: -128,
        z0: -128,
        size: 256,
        heightTexture: [lab.air.uniforms.tHeight.value.image.width, lab.air.uniforms.tHeight.value.image.height],
        kindTexture: [lab.air.uniforms.tKind.value.image.width, lab.air.uniforms.tKind.value.image.height],
        state: [world.state.N, world.state.cell],
        home: [...world.home],
        edge: world.edge,
      },
      world: {
        trees: treeRows.length,
        entityTrees: treeRows.filter((tree) => tree.kind !== 'bush').length,
        bushes: treeRows.filter((tree) => tree.kind === 'bush').length,
        parts: world.parts.length,
        colliders: world.colliders.length,
        tiles: [...lab.ruin.tiles],
        seedCounts: seedCounts.sort((a, b) => a - b),
        spells: lab.spells?.spells?.map?.((spell) => spell.key) ?? null,
      },
      candidates: evaluated.map((candidate) => ({
        id: candidate.id,
        label: candidate.label,
        anchor: candidate.anchor,
        connector: candidate.connector,
        route: candidate.route,
        clearingSeed: candidate.clearing,
        connectorSummary: candidate.connectorSummary,
        routeSummary: candidate.routeSummary,
        recommendedClearing: candidate.recommendedClearing,
        clearingAlternatives: candidate.clearingAlternatives,
        clearingRouteGap: candidate.clearingRouteGap,
        connectionGap: candidate.connectionGap,
        combinedScore: candidate.combinedScore,
        leadingRouteSamples: candidate.routeSamples.filter((_, index) => index % 5 === 0 || index === candidate.routeSamples.length - 1),
        nearbyTrees: treeRows
          .map((tree) => ({
            ...tree,
            routeDistance: Math.min(...candidate.routeSamples.map((row) => Math.hypot(row.x - tree.x, row.z - tree.z))),
            clearingSurfaceDistance: Math.hypot(tree.x - candidate.recommendedClearing.center[0], tree.z - candidate.recommendedClearing.center[1]) - tree.colliderRadius,
          }))
          .filter((tree) => tree.routeDistance < 16 || tree.clearingSurfaceDistance < 20)
          .sort((a, b) => Math.min(a.routeDistance, a.clearingSurfaceDistance) - Math.min(b.routeDistance, b.clearingSurfaceDistance)),
      })),
      selected: {
        id: selected.id,
        label: selected.label,
        anchor: selected.anchor,
        connector: selected.connector,
        connectorSummary: selected.connectorSummary,
        connectorSamples: selected.connectorSamples,
        route: selected.route,
        routeSummary: selected.routeSummary,
        routeSamples: selected.routeSamples,
        clearing: selected.recommendedClearing,
        scan,
      },
      shadows,
      terrainMesh,
      errors: [...lab.errors],
      pageErrors,
      timingNow: performance.now(),
    };
  }, { candidates, pageErrors, preferredId });

  const renderPerf = await page.evaluate(() => {
    const start = performance.now();
    window.lab.step(1 / 60, 120);
    return {
      frames: 120,
      ms: performance.now() - start,
      render: {
        calls: window.lab.renderer.info.render.calls,
        triangles: window.lab.renderer.info.render.triangles,
        points: window.lab.renderer.info.render.points,
      },
      tiles: [...window.lab.ruin.tiles],
    };
  });

  const selected = survey.selected;
  const start = selected.route[0];
  const middle = selected.route[Math.floor(selected.route.length / 2)];
  const clearing = selected.clearing.center;
  const clearingHeight = selected.clearing.heightMean;
  await page.evaluate(({ start, middle, clearing, clearingHeight }) => {
    window.lab.view([start[0] + 8, 10, start[1] + 14], [middle[0], 1.4, middle[1]]);
    window.lab.step(1 / 60, 30);
  }, { start, middle, clearing, clearingHeight });
  await page.screenshot({ path: '_verify_c3c_survey_route.png' });

  await page.evaluate(({ middle, clearing, clearingHeight }) => {
    window.lab.view([middle[0] - 8, 15, middle[1] + 24], [clearing[0], clearingHeight + 0.7, clearing[1]]);
    window.lab.step(1 / 60, 30);
  }, { middle, clearing, clearingHeight });
  await page.screenshot({ path: '_verify_c3c_survey_approach.png' });

  await page.evaluate(({ clearing, clearingHeight }) => {
    const x = clearing[0], z = clearing[1];
    window.lab.view([x + 14, 11, z + 17], [x, clearingHeight + 0.5, z]);
    window.lab.step(1 / 60, 30);
  }, { clearing, clearingHeight });
  await page.screenshot({ path: '_verify_c3c_survey_clearing.png' });

  const finalErrors = await page.evaluate(() => [...window.lab.errors]);
  const report = {
    ok: response?.status() === 200 && survey.build.includes('Bn6g_D08') && survey.errors.length === 0 && pageErrors.length === 0 && finalErrors.length === 0,
    target: {
      httpStatus: response?.status(),
      build: survey.build,
      url: survey.url,
      requestedUrl: url,
      quality: survey.quality,
    },
    init: { wallMs, timings },
    performance: renderPerf,
    map: survey.map,
    world: survey.world,
    candidates: survey.candidates,
    selected: survey.selected,
    shadows: survey.shadows,
    terrainMesh: survey.terrainMesh,
    errors: [...new Set([...survey.errors, ...pageErrors, ...finalErrors])],
  };
  await writeFile('_c3c_survey.json', `${JSON.stringify(report, null, 2)}\n`, 'utf8');
  console.log(JSON.stringify({
    ok: report.ok,
    build: report.target.build,
    selected: report.selected.id,
    candidates: report.candidates.map((candidate) => ({
      id: candidate.id,
      score: roundNumber(candidate.combinedScore),
      length: roundNumber(candidate.routeSummary.length),
      slopeMean: roundNumber(candidate.routeSummary.slopeMean),
      slopeP95: roundNumber(candidate.routeSummary.slopeP95),
      slopeMax: roundNumber(candidate.routeSummary.slopeMax),
      treeClearance: roundNumber(candidate.routeSummary.treeClearanceMin),
      streamDistance: roundNumber(candidate.routeSummary.streamDistanceMin),
      padClearance: roundNumber(candidate.routeSummary.padClearanceMin),
      edgeMargin: roundNumber(candidate.routeSummary.edgeMarginMin),
      clearing: candidate.recommendedClearing.center,
      clearingSlopeP95: roundNumber(candidate.recommendedClearing.slopeP95),
      clearingTreeClearance: roundNumber(candidate.recommendedClearing.treeClearanceMin),
      clearingEdgeMargin: roundNumber(candidate.recommendedClearing.edgeMargin),
    })),
    errors: report.errors,
  }, null, 2));
} finally {
  await browser.close();
}

function roundNumber(value) {
  return Number(value.toFixed(4));
}
