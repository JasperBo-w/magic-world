import { chromium } from 'playwright-core';
import { createServer } from 'node:http';
import { createReadStream, existsSync, mkdirSync, statSync } from 'node:fs';
import { extname, join, normalize, resolve } from 'node:path';
import { writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';

const root = resolve('dist');
const outDir = resolve('AI_HANDOFF/evidence/debris-smooth');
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
  args: ['--mute-audio', '--enable-unsafe-webgpu', '--enable-unsafe-swiftshader'],
});

const pageErrors = [];
const consoleErrors = [];

try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('pageerror', (e) => pageErrors.push('PAGE ' + e.message));
  page.on('console', (m) => {
    if (m.type() === 'warning' && /no buildings|webgpu|gpu/i.test(m.text())) console.error('WARN:', m.text());
    if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) consoleErrors.push(m.text());
  });

  // Real-time rendering (no ?capture) so real RAF + async WebGPU readbacks run
  await page.goto(`${baseUrl}/?sandbox&third&quality=high&slow`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.lab?.ready, null, { timeout: 90000 });
  const hasRuin = await page.evaluate(() => Boolean(window.lab?.ruin?.mesh));
  assert(hasRuin, 'Expected window.lab.ruin.mesh to be initialized (WebGPU required)');

  await page.evaluate(async () => {
    window.lab.begin?.();
    window.lab.teleport(38, 18, 56, 36);
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  });

  // 1. Trigger a building blast and sample 90 consecutive RAF frames
  await page.evaluate(() => {
    const t = new window.lab.THREE.Vector3(54, window.lab.ground(54, 34) + 3, 34);
    window.lab.ruin.blast(t, 12, 2.2);
  });

  // Helper inside page to sample N frames of instanced matrix translations
  const sampleBlast = await page.evaluate(async () => {
    const ruin = window.lab.ruin;
    const arr = ruin.mesh.instanceMatrix.array;
    const count = ruin.count;
    const s0 = ruin.world.stepCount;
    const t0 = performance.now();
    const frames = [];
    for (let f = 0; f < 90; f++) {
      await new Promise((r) => requestAnimationFrame(r));
      const snap = new Float32Array(count * 3);
      for (let k = 0; k < count; k++) {
        const o = k * 16;
        snap[k * 3] = arr[o + 12];
        snap[k * 3 + 1] = arr[o + 13];
        snap[k * 3 + 2] = arr[o + 14];
      }
      frames.push({ t: performance.now(), snap });
    }
    const elapsedSec = (performance.now() - t0) / 1000;
    const deltaSteps = ruin.world.stepCount - s0;
    const stepsPerSec = elapsedSec > 0 ? +(deltaSteps / elapsedSec).toFixed(1) : 0;
    const simSpeedRatio = +(stepsPerSec / 60).toFixed(3);
    const moving = [];
    for (let k = 0; k < count; k++) {
      let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9, minZ = 1e9, maxZ = -1e9;
      for (let f = 0; f < frames.length; f++) {
        const x = frames[f].snap[k * 3], y = frames[f].snap[k * 3 + 1], z = frames[f].snap[k * 3 + 2];
        if (x < minX) minX = x; if (x > maxX) maxX = x;
        if (y < minY) minY = y; if (y > maxY) maxY = y;
        if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
      }
      const span = Math.hypot(maxX - minX, maxY - minY, maxZ - minZ);
      if (span > 1.5) moving.push(k);
    }
    let activeWindows = 0, movingFrames = 0;
    const ratios = [];
    for (const k of moving) {
      let pieceActive = 0, pieceMoved = 0;
      const steps = [];
      for (let f = 1; f < frames.length; f++) {
        const a = frames[f - 1].snap, b = frames[f].snap;
        const dt = Math.max(1e-3, Math.min(0.05, (frames[f].t - frames[f - 1].t) / 1000));
        const dx = b[k * 3] - a[k * 3], dy = b[k * 3 + 1] - a[k * 3 + 1], dz = b[k * 3 + 2] - a[k * 3 + 2];
        const d = Math.hypot(dx, dy, dz);
        steps.push({ d, v: d / dt });
      }
      // Look at the active falling segment of each piece (from first motion until it settles)
      let first = steps.findIndex((s) => s.d > 0.005);
      let last = -1;
      for (let i = steps.length - 1; i >= 0; i--) if (steps[i].d > 0.005) { last = i; break; }
      if (first >= 0 && last - first >= 10) {
        const seg = steps.slice(first, last + 1);
        pieceActive = seg.length;
        pieceMoved = seg.filter((s) => s.d > 0.0005).length;
        activeWindows += pieceActive;
        movingFrames += pieceMoved;
        const adj = [];
        for (let i = 1; i < seg.length; i++) {
          const prev = seg[i - 1].v, cur = seg[i].v;
          if (Math.max(prev, cur) > 0.25) adj.push(Math.abs(cur - prev) / Math.max(prev, cur, 0.25));
        }
        if (adj.length) {
          adj.sort((a, b) => a - b);
          ratios.push(adj[Math.floor(adj.length * 0.5)]);
        }
      }
    }
    ratios.sort((a, b) => a - b);
    return {
      movingCount: moving.length,
      activeWindows,
      movingFrames,
      activeMoveRatio: activeWindows > 0 ? +(movingFrames / activeWindows).toFixed(4) : 0,
      medianAdjStepDelta: ratios.length ? +ratios[Math.floor(ratios.length * 0.5)].toFixed(3) : 0,
      elapsedSec: +elapsedSec.toFixed(2),
      deltaSteps,
      stepsPerSec,
      simSpeedRatio,
      card: {
        step: +ruin.card.step.toFixed(2),
        frame: +ruin.card.frame.toFixed(2),
        behind: +ruin.card.behind.toFixed(3),
      },
      broken: ruin.broken,
      readVersion: ruin.world.readVersion,
      readStep: ruin.world.readStep,
    };
  });
  console.log('sampleBlast:', JSON.stringify(sampleBlast));

  // 2. Capture 3 collapse screenshots during a large surge blast (radius = 28)
  await page.evaluate(async () => {
    window.lab.reset();
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    window.lab.setFlight(true);
    window.lab.walker.feet.set(28, window.lab.ground(28, 12) + 16, 12);
    window.lab.walker.yaw = Math.atan2(54 - 28, 34 - 12);
    window.lab.walker.pitch = 0.25;
    await new Promise((r) => requestAnimationFrame(r));
    const t = new window.lab.THREE.Vector3(54, window.lab.ground(54, 34) + 2, 34);
    window.lab.ruin.blast(t, 28, 3.0);
  });

  for (const [idx, waitMs] of [[1, 180], [2, 340], [3, 520]]) {
    await page.waitForTimeout(waitMs);
    await page.screenshot({ path: join(outDir, `collapse-${idx}.jpg`), type: 'jpeg', quality: 90 });
  }

  // Sample real-time physics cadence over 120 RAF frames after the surge blast
  const bigBlastSpeed = await page.evaluate(async () => {
    const ruin = window.lab.ruin;
    const s0 = ruin.world.stepCount;
    const t0 = performance.now();
    for (let f = 0; f < 120; f++) {
      await new Promise((r) => requestAnimationFrame(r));
    }
    const elapsedSec = (performance.now() - t0) / 1000;
    const deltaSteps = ruin.world.stepCount - s0;
    const stepsPerSec = elapsedSec > 0 ? +(deltaSteps / elapsedSec).toFixed(1) : 0;
    return {
      elapsedSec: +elapsedSec.toFixed(2),
      deltaSteps,
      stepsPerSec,
      simSpeedRatio: +(stepsPerSec / 60).toFixed(3),
      card: {
        step: +ruin.card.step.toFixed(2),
        frame: +ruin.card.frame.toFixed(2),
        behind: +ruin.card.behind.toFixed(3),
      },
      broken: ruin.broken,
    };
  });
  console.log('bigBlastSpeed:', JSON.stringify(bigBlastSpeed));

  // 3. Verify reset snaps all visual matrices cleanly back to pos0
  const resetCheck = await page.evaluate(async () => {
    window.lab.reset();
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    const ruin = window.lab.ruin;
    const arr = ruin.mesh.instanceMatrix.array;
    const pos0 = ruin.memory.pos;
    // Compare rendered mesh translation vs authoritative pos0 (remember base rotationX(-PI/2): (px, py, pz) -> (px, pz, -py))
    let maxResetErr = 0;
    for (let k = 0; k < ruin.count; k++) {
      const o = k * 16;
      // Skip tree parts (hidden with scale 0)
      const sx = Math.hypot(arr[o], arr[o + 1], arr[o + 2]);
      if (sx < 1e-4) continue;
      const err = Math.hypot(arr[o + 12] - pos0[k * 3], arr[o + 13] - pos0[k * 3 + 2], arr[o + 14] - (-pos0[k * 3 + 1]));
      if (err > maxResetErr) maxResetErr = err;
    }
    return {
      brokenAfterReset: ruin.broken,
      maxResetErr: +maxResetErr.toFixed(6),
    };
  });

  assert(sampleBlast.movingCount >= 10, `Expected >= 10 moving pieces, got ${sampleBlast.movingCount}`);
  assert(sampleBlast.activeMoveRatio >= 0.90, `Expected activeMoveRatio >= 0.90, got ${sampleBlast.activeMoveRatio}`);
  assert(sampleBlast.medianAdjStepDelta <= 0.35, `Expected medianAdjStepDelta <= 0.35, got ${sampleBlast.medianAdjStepDelta}`);
  assert(sampleBlast.stepsPerSec >= 42, `Expected small-blast stepsPerSec >= 42, got ${sampleBlast.stepsPerSec}`);
  assert(bigBlastSpeed.stepsPerSec >= 38, `Expected big-blast stepsPerSec >= 38, got ${bigBlastSpeed.stepsPerSec}`);
  assert.equal(resetCheck.brokenAfterReset, 0);
  assert(resetCheck.maxResetErr < 0.001, `Expected maxResetErr < 0.001, got ${resetCheck.maxResetErr}`);
  assert.equal(pageErrors.length, 0, `Unexpected pageErrors: ${pageErrors.join('; ')}`);
  assert.equal(consoleErrors.length, 0, `Unexpected consoleErrors: ${consoleErrors.join('; ')}`);

  const report = {
    ok: true,
    sampleBlast,
    bigBlastSpeed,
    resetCheck,
    pageErrors,
    consoleErrors,
  };
  await writeFile(join(outDir, 'result.json'), JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
} finally {
  await browser.close();
  server.close();
}
