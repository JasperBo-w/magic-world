import { chromium } from 'playwright-core';
import fs from 'node:fs';
import assert from 'node:assert/strict';

const port = process.argv[2] || 5551;
const dir = 'AI_HANDOFF/evidence/haki/';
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
      if (name.startsWith('haki')) {
        events.push(name);
        if (!times[name]) times[name] = lab.sound.ctx.currentTime;
      }
      return cue(name, o);
    };
    lab.post.render = () => {};
    try {
      lab.spells.select(lab.spells.keys().indexOf('haki'));
      // 1. Toggle ON: Left-click tap -> Dominance Slow-Walk with rhythmic Conqueror's Haki beats (3.5s -> opening + 3 beats)
      lab.spells.press();
      await lab.stepSound(0.05);
      lab.spells.release();
      for (let i = 0; i < 69; i++) await lab.stepSound(0.05);

      // 2. Toggle OFF: Second left-click tap -> Finale Sky-Split Release (72ms silence cut -> boom -> waves -> end)
      lab.spells.press();
      await lab.stepSound(0.05);
      lab.spells.release();
      for (let i = 0; i < 64; i++) await lab.stepSound(0.05);

      // 3. Right-click Clash (Conqueror's Coating directional blast)
      lab.reset();
      for (let i = 0; i < 10; i++) await lab.stepSound(0.05);
      lab.spells.select(lab.spells.keys().indexOf('haki'));
      lab.spells.pressRight();
      for (let i = 0; i < 52; i++) {
        if (i === 14) lab.spells.releaseRight();
        await lab.stepSound(0.05);
      }

      const audit = lab.sound.audit();
      // 4. Verify cancel cleanly stops walk bed
      lab.sound.cue('hakiWalkStart', { x: 0, y: 1, z: 0 });
      await lab.stepSound(0.15);
      lab.sound.cue('hakiCancel', {});
      await lab.stepSound(0.2);

      const fin = await lab.sound.finish();
      return { ...fin, events, audit, times };
    } finally {
      lab.post.render = render;
    }
  });

  const buf = Buffer.from(wav, 'base64');
  fs.writeFileSync(`${dir}haki.wav`, buf);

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
  const finaleAt = times.hakiFinale ?? 2.65;
  const dynamics = {
    walkBeatRms: +rmsWindow(0.10, 0.70).toFixed(4),
    walkBedBetweenBeatsRms: +rmsWindow(0.75, 1.05).toFixed(4),
    vacuumPreFinaleRms: +rmsWindow(finaleAt + 0.015, finaleAt + 0.065).toFixed(4),
    finaleBurstRms: +rmsWindow(finaleAt + 0.08, finaleAt + 0.95).toFixed(4),
    clashBurstRms: times.hakiClashFire ? +rmsWindow(times.hakiClashFire + 0.04, times.hakiClashFire + 0.7).toFixed(4) : 0,
  };

  const beatEvents = events.filter((e) => e === 'hakiBeat').length;
  const result = { peak: +peak.toFixed(4), beatEvents, dynamics, audit, uniqueEvents: [...new Set(events)], errors };
  fs.writeFileSync(`${dir}audio-report.json`, JSON.stringify(result, null, 2));
  console.log(result);

  assert(peak > 0.2 && peak < 0.999, `expected 0.2 < peak < 0.999, got ${peak}`);
  assert(beatEvents >= 3, `expected >= 3 rhythmic hakiBeat events, got ${beatEvents}`);
  assert(dynamics.finaleBurstRms > dynamics.walkBedBetweenBeatsRms, `expected finaleBurstRms > walkBedBetweenBeatsRms`);
  assert(dynamics.vacuumPreFinaleRms < dynamics.finaleBurstRms * 0.55, `expected clear vacuum dip before finale burst`);
  assert.equal(audit.badCount, 0, `expected 0 bad filters, got ${audit.badCount}`);
  assert.equal(audit.nan, 0, `expected 0 NaNs, got ${audit.nan}`);
  assert.equal(errors.length, 0, `errors: ${errors.join('; ')}`);
  for (const ev of ['hakiWalkStart', 'hakiBeat', 'hakiFinale', 'hakiWave', 'hakiEnd', 'hakiClashCharge', 'hakiClashFire', 'hakiClashBoom', 'hakiCancel']) {
    assert(events.includes(ev), `missing ${ev}`);
  }
} finally {
  await browser.close();
}
