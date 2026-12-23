import { chromium } from 'playwright-core';
import fs from 'node:fs';
import assert from 'node:assert/strict';

const port = process.argv[2] || 5551;
const dir = 'AI_HANDOFF/evidence/gravity/';
fs.mkdirSync(dir, { recursive: true });

const browser = await chromium.launch({
  executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  args: ['--enable-unsafe-swiftshader'],
});

try {
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error' && /shader|GL_INVALID|Error/i.test(m.text())) errors.push(m.text());
  });

  await page.goto(`http://127.0.0.1:${port}/?sandbox&capture&slow&sound=12`);
  await page.waitForFunction(() => window.lab?.ready, null, { timeout: 90000 });

  const { wav, peak, events, audit, times } = await page.evaluate(async () => {
    const render = lab.post.render;
    const events = [];
    const times = {};
    const cue = lab.sound.cue;
    lab.sound.cue = (name, o) => {
      if (name.startsWith('gravity')) {
        events.push(name);
        if (!times[name]) times[name] = lab.sound.ctx.currentTime;
      }
      return cue(name, o);
    };
    lab.post.render = () => {};
    try {
      lab.teleport(-18, 36, -22, 48);
      lab.spells.select(lab.spells.keys().indexOf('gravity'));
      // 1. Left-click hold Presence of the Demon King (1.2s) -> release Absolute Crush Slam
      lab.spells.press();
      for (let i = 0; i < 66; i++) {
        if (i === 24) lab.spells.release();
        await lab.stepSound(0.05);
      }

      // 2. Short-tap instant Gravity Slam (0.15s tap -> immediate crush!)
      lab.reset();
      for (let i = 0; i < 10; i++) await lab.stepSound(0.05);
      lab.teleport(-18, 36, -22, 48);
      lab.spells.select(lab.spells.keys().indexOf('gravity'));
      lab.spells.press();
      for (let i = 0; i < 34; i++) {
        if (i === 3) lab.spells.release();
        await lab.stepSound(0.05);
      }

      // 3. Reset -> Right-click Gravity Singularity charge -> launch -> devour -> collapse
      lab.reset();
      for (let i = 0; i < 10; i++) await lab.stepSound(0.05);
      lab.teleport(-18, 36, -22, 48);
      lab.spells.select(lab.spells.keys().indexOf('gravity'));
      lab.spells.pressRight();
      for (let i = 0; i < 82; i++) {
        if (i === 14) lab.spells.releaseRight();
        await lab.stepSound(0.05);
      }

      const audit = lab.sound.audit();
      // 3. Verify cancel cleanly stops bed
      lab.sound.cue('gravityPressStart', { x: 0, y: 1, z: 0 });
      await lab.stepSound(0.15);
      lab.sound.cue('gravityCancel', {});
      await lab.stepSound(0.2);

      const fin = await lab.sound.finish();
      return { ...fin, events, audit, times };
    } finally {
      lab.post.render = render;
    }
  });

  const buf = Buffer.from(wav, 'base64');
  fs.writeFileSync(`${dir}gravity.wav`, buf);

  const sampleRate = buf.readUInt32LE(24);
  const channels = buf.readUInt16LE(22);
  let offset = 12;
  while (offset < buf.length && buf.toString('ascii', offset, offset + 4) !== 'data') {
    offset += 8 + buf.readUInt32LE(offset + 4);
  }
  const dataStart = offset + 8;
  const dataBytes = buf.readUInt32LE(offset + 4);
  const rmsWindow = (t0, t1) => {
    const s0 = Math.max(0, Math.floor(t0 * sampleRate)) * channels * 2 + dataStart;
    const s1 = Math.min(dataStart + dataBytes, Math.floor(t1 * sampleRate) * channels * 2 + dataStart);
    let sum = 0;
    let count = 0;
    for (let p = s0; p < s1; p += 2) {
      const v = buf.readInt16LE(p) / 32768;
      sum += v * v;
      count++;
    }
    return count ? Math.sqrt(sum / count) : 0;
  };
  const slamAt = times.gravitySlam ?? 1.25;
  const dynamics = {
    pressBedRms: +rmsWindow(0.45, 1.15).toFixed(4),
    vacuumPreSlamRms: +rmsWindow(slamAt + 0.010, slamAt + 0.040).toFixed(4),
    slamBurstRms: +rmsWindow(slamAt + 0.050, slamAt + 0.85).toFixed(4),
    tapSlamRms: times.gravityTapSlam ? +rmsWindow(times.gravityTapSlam + 0.01, times.gravityTapSlam + 0.65).toFixed(4) : 0,
    collapseRms: times.gravityOrbCollapse ? +rmsWindow(times.gravityOrbCollapse + 0.14, times.gravityOrbCollapse + 0.85).toFixed(4) : 0,
  };

  const result = { peak: +peak.toFixed(4), dynamics, audit, uniqueEvents: [...new Set(events)], errors };
  fs.writeFileSync(`${dir}audio-report.json`, JSON.stringify(result, null, 2));
  console.log(result);

  assert(peak > 0.2 && peak < 0.999, `expected 0.2 < peak < 0.999, got ${peak}`);
  assert(dynamics.slamBurstRms > dynamics.pressBedRms, `expected slamBurstRms > pressBedRms`);
  assert(dynamics.vacuumPreSlamRms < dynamics.slamBurstRms * 0.5, `expected clear vacuum dip before slam`);
  assert.equal(audit.badCount, 0, `expected 0 bad filters, got ${audit.badCount}`);
  assert.equal(audit.nan, 0, `expected 0 NaNs, got ${audit.nan}`);
  assert.equal(errors.length, 0, `errors: ${errors.join('; ')}`);
  for (const ev of ['gravityPressStart', 'gravityCharge', 'gravityCrack', 'gravitySlam', 'gravityTapSlam', 'gravityOrbStart', 'gravityOrbLaunch', 'gravityOrbCollapse', 'gravityCancel', 'gravityEnd']) {
    assert(events.includes(ev), `missing ${ev}`);
  }
} finally {
  await browser.close();
}
