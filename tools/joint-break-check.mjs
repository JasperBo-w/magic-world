// Verify GPU fracture flags against complete records from the very same solver step.
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { guard } from './no-pointer-lock.mjs';

guard(chromium);
const dir = 'AI_HANDOFF/evidence/ruin-perf/';
mkdirSync(dir, { recursive: true });
const browser = await chromium.launch({ channel: 'msedge', headless: true,
  args: ['--mute-audio', '--ignore-gpu-blocklist', '--use-angle=d3d11'] });
try {
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => {
    if (m.type() === 'error' && !m.text().includes('Failed to load resource')) errors.push(m.text());
  });
  await page.goto('http://127.0.0.1:5551/?sandbox&capture&quality=balanced');
  await page.waitForFunction(() => window.lab?.ready, null, { timeout: 90000 });
  const report = await page.evaluate(async () => {
    const r = lab.ruin, w = r.world, s = w.solver;
    if (!w.autoBreaksOnly) throw Error('Compact readback disabled');
    const initial = r.mesh.instanceMatrix.array.slice(0, r.count * 16);
    const samples = [];
    const compare = async stage => {
      // Enqueue both copies synchronously, before the next step or any break callbacks.
      const [flags, full] = await Promise.all([s.readJointBreaks(), s.readJoints()]);
      if (flags.length !== s.jointCount || full.length !== flags.length * 40) throw Error('Unexpected slot count');
      let mismatch = 0, disabled = 0;
      for (let i = 0; i < flags.length; i++) {
        const off = full[i*40 + 3] === 0 && full[i*40 + 7] === 0;
        if (Number(off) !== flags[i]) mismatch++;
        if (off) disabled++;
      }
      samples.push({ stage, mismatch, disabled, slots: flags.length, fullBytes: full.byteLength, flagBytes: flags.byteLength });
    };
    const advance = async n => {
      for (let i = 0; i < n; i++) {
        lab.step(1/30);
        await w.device.queue.onSubmittedWorkDone();
        await new Promise(requestAnimationFrame);
      }
    };
    const blast = () => r.blast(new lab.THREE.Vector3(54, lab.ground(54,34)+3, 34), 12, 3.5);
    await compare('start');
    const initialBroken = r.broken;
    let callbacks = 0;
    w.onBreak(() => callbacks++);
    blast();
    const direct = r.broken;
    await advance(4);
    await compare('impact');
    await advance(36);
    await compare('collapse');
    const collapsed = r.broken, fallen = r.fallen;
    await w.readJoints();
    const loadRead = r.structure.joints.some(j => j && j.force.linear > 0);
    lab.reset();
    await advance(8);
    await compare('reset');
    const reset = r.broken;
    let matrixError = 0;
    const restored = r.mesh.instanceMatrix.array;
    for (let i = 0; i < initial.length; i++) matrixError = Math.max(matrixError, Math.abs(initial[i] - restored[i]));
    blast();
    await advance(16);
    await compare('repeat');
    return { build: document.querySelector('script[type=module][src*="index-"]').src, samples,
      initialBroken, direct, collapsed, fallen, callbacks, loadRead, reset, matrixError, repeat: r.broken, errors: lab.errors };
  });
  report.errors.push(...errors);
  writeFileSync(dir + 'joint-break-check.json', JSON.stringify(report, null, 2));
  console.log(report);
  assert.deepEqual(report.errors, []);
  assert.ok(report.samples.every(x => !x.mismatch && x.slots > 0));
  assert.equal(report.initialBroken, 0);
  assert.ok(report.direct > 0 && report.collapsed > report.direct && report.fallen > 0 && report.callbacks > 0);
  assert.ok(report.loadRead);
  assert.equal(report.reset, 0);
  assert.ok(report.matrixError < 0.001 && report.repeat > 0);
} finally {
  await browser.close();
}
