import { chromium } from 'playwright-core';
import fs from 'node:fs';
import assert from 'node:assert/strict';

const dir = 'AI_HANDOFF/evidence/chibaku/';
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

  await page.goto('http://127.0.0.1:5551/?sandbox&capture&slow&sound=12');
  await page.waitForFunction(() => window.lab?.ready, null, { timeout: 90000 });

  const { wav, peak, events, audit, times } = await page.evaluate(async () => {
    const render = lab.post.render;
    const events = [];
    const times = {};
    const cue = lab.sound.cue;
    lab.sound.cue = (name, o) => {
      if (name.startsWith('chibaku')) {
        events.push(name);
        if (!times[name]) times[name] = lab.sound.ctx.currentTime;
      }
      return cue(name, o);
    };
    lab.post.render = () => {};
    try {
      lab.spells.select(lab.spells.keys().indexOf('chibaku'));
      // Main Tengai sequence: gather (3.25s) -> hover -> tengai -> collide -> impact -> tail
      lab.spells.press();
      for (let i = 0; i < 210; i++) {
        if (i === 65) lab.spells.release();
        if (i === 76) lab.spells.pressRight();
        if (i === 78) lab.spells.releaseRight();
        await lab.stepSound(0.05);
      }
      const audit = lab.sound.audit();
      // Also verify chibakuDrop + chibakuCancel cleanly via cue
      lab.sound.cue('chibakuStart', { x: 0, y: 0, z: -20 });
      await lab.stepSound(0.2);
      lab.sound.cue('chibakuDrop', { x: 0, y: 0, z: -20 });
      await lab.stepSound(0.2);
      lab.sound.cue('chibakuCancel', {});
      await lab.stepSound(0.2);
      const fin = await lab.sound.finish();
      return { ...fin, events, audit, times };
    } finally {
      lab.post.render = render;
    }
  });

  const buf = Buffer.from(wav, 'base64');
  fs.writeFileSync(`${dir}chibaku.wav`, buf);

  // Parse 16-bit PCM WAV data chunk to inspect physical RMS dynamics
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
  const impactAt = times.chibakuImpact ?? 5.5;
  const dynamics = {
    gatherRms: +rmsWindow(0.8, 2.8).toFixed(4),
    hoverRms: +rmsWindow(3.3, 3.7).toFixed(4),
    vacuumPreImpactRms: +rmsWindow(impactAt + 0.015, impactAt + 0.055).toFixed(4),
    impactBurstRms: +rmsWindow(impactAt + 0.07, impactAt + 0.75).toFixed(4),
  };

  console.log({ peak: +peak.toFixed(4), dynamics, audit, uniqueEvents: [...new Set(events)], errors });
  assert(peak > 0.25 && peak < 0.99, `expected 0.25 < peak < 0.99, got ${peak}`);
  assert.equal(audit.badCount, 0, `expected 0 bad filters, got ${audit.badCount}`);
  assert.equal(audit.nan, 0, `expected 0 NaNs, got ${audit.nan}`);
  assert.equal(errors.length, 0, `errors: ${errors.join('; ')}`);
  for (const ev of ['chibakuStart', 'chibakuCharge', 'chibakuSlab', 'chibakuCrush', 'chibakuHover', 'chibakuTengai', 'chibakuCollide', 'chibakuImpact', 'chibakuDrop', 'chibakuCancel']) {
    assert(events.includes(ev), `missing ${ev}`);
  }
} finally {
  await browser.close();
}
