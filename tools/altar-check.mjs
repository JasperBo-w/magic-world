import { chromium } from 'playwright-core';
import fs from 'node:fs';
import assert from 'node:assert/strict';

const port = process.argv[2] || 5551;
const dir = 'AI_HANDOFF/evidence/altar/';
fs.mkdirSync(dir, { recursive: true });

const browser = await chromium.launch({
  executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  args: ['--enable-unsafe-swiftshader'],
});

try {
  // ---- Part 1: Visual & Combat Probe (Third-Person Sandbox) ----
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  const frames = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error' && /shader|GL_INVALID|Error/i.test(m.text())) errors.push(m.text());
  });

  await page.goto(`http://127.0.0.1:${port}/?sandbox&capture&slow`);
  await page.waitForFunction(() => window.lab?.ready, null, { timeout: 90000 });

  await page.evaluate(() => {
    lab.third = true;
    lab.tourTown(1);
  });

  const stepBatch = async (name, steps, actionFn = null, snapShot = false) => {
    const state = await page.evaluate(
      ([steps, fnStr]) => {
        const { spells: s, post, altar } = lab;
        const render = post.render;
        if (fnStr) new Function('s', 'altar', 'lab', fnStr)(s, altar, lab);
        try {
          post.render = () => {};
          if (steps > 1) lab.step(0.05, steps - 1);
        } finally {
          post.render = render;
        }
        lab.step(0.05);
        return {
          name: '',
          ...altar.debug,
          promptShown: !document.getElementById('altar-tip')?.hidden,
          bossHudShown: !document.getElementById('boss-hud')?.hidden,
          errors: [...lab.errors],
        };
      },
      [steps, actionFn],
    );
    state.name = name;
    frames.push(state);
    console.log(
      name,
      state.phase,
      'hp=' + state.hp + '/' + state.maxHp,
      'atk=' + state.attack,
      'spikes=' + state.spikesActive,
      'beam=' + state.beamActive,
      'meteors=' + state.meteorsActive,
      'kneel=' + state.kneel,
    );
    if (snapShot) await page.screenshot({ path: `${dir}${name}.jpg`, quality: 92 });
    return state;
  };

  const idleS = await stepBatch('altar_idle', 4, '', false);
  const sumS = await stepBatch('altar_summoning', 28, 'altar.interact();', false);
  // Hero Full-Body 3/4 Shot of the Sculpted 9.6m Ancient Obsidian Knight-Titan + 6.8m Greatsword!
  const closeupS = await stepBatch(
    'titan_closeup',
    30,
    `lab.walker.place(14, -12, Math.atan2(5 - 14, -31 - (-12))); lab.walker.pitch = 0.12;`,
    true,
  );

  // Attack 1: Seismic Greatsword Fissure Wave (angled side-3/4 view so all erupting basalt spikes show clearly!)
  const cleaveS = await stepBatch(
    'titan_cleave_spikes',
    24,
    `lab.walker.place(20, -14, Math.atan2(altar.debug.x - 20, altar.debug.z - (-14))); lab.walker.pitch = 0.06; altar.triggerAttack('cleave');`,
    true,
  );

  // Attack 3: Core Annihilation Sweeping Beam (chest claws open + blazing sweeping plasma laser!)
  const beamS = await stepBatch(
    'titan_beam_sweep',
    28,
    `lab.walker.place(19, -10, Math.atan2(altar.debug.x - 19, altar.debug.z - (-10))); lab.walker.pitch = 0.05; altar.triggerAttack('beam');`,
    true,
  );

  // Attack 2: Colossal Leap Slam mid-air with ground target danger ring (camera pitched up to frame airborne Titan!)
  const leapS = await stepBatch(
    'titan_leap_air',
    21,
    `lab.walker.place(5, -4, Math.atan2(altar.debug.x - 5, altar.debug.z - (-4))); lab.walker.pitch = 0.28; altar.triggerAttack('leap');`,
    true,
  );
  // Let Leap land
  await stepBatch('titan_leap_land', 18, '');

  // Attack 4: Monolith Meteor Barrage (pulled back to frame all 4 orbiting/flying glowing obsidian spears!)
  const volleyS = await stepBatch(
    'titan_volley',
    15,
    `lab.walker.place(altar.debug.x + 15, altar.debug.z + 18, Math.atan2(-15, -18)); lab.walker.pitch = 0.16; altar.triggerAttack('volley');`,
    true,
  );

  // Gravity Magic -> forces Titan to KNEEL & interrupts!
  const gravK = await stepBatch(
    'titan_gravity_kneel',
    10,
    `lab.walker.place(altar.debug.x + 12, altar.debug.z + 12, Math.atan2(-12, -12)); lab.walker.pitch = 0.06; s.select(s.keys().indexOf('gravity')); s.press();`,
    true,
  );
  await stepBatch('titan_gravity_release', 6, 's.release();');

  // Conqueror's Haki -> staggers & deals damage
  const hakiSt = await stepBatch(
    'titan_haki_stagger',
    6,
    `lab.step(0.05, 42); s.select(s.keys().indexOf('haki')); s.press();`,
    false,
  );
  await stepBatch('titan_haki_end', 4, 's.release(); s.select(0);');

  // Defeat & Re-arm
  const defS = await stepBatch('titan_defeated', 6, 'altar.damage(9999, null, 4, "fire");', false);
  const rearmS = await stepBatch('altar_rearmed', 74, '');
  const rstS = await stepBatch('final_reset', 4, 'lab.reset();');

  fs.writeFileSync(`${dir}report.json`, JSON.stringify({ frames, errors }, null, 2));

  assert.equal(idleS.phase, 'idle');
  assert.equal(idleS.nearAltar, true);
  assert.equal(idleS.promptShown, true);
  assert.equal(sumS.phase, 'summoning');
  assert.equal(closeupS.phase, 'active');
  assert.equal(closeupS.bossHudShown, true);
  assert(cleaveS.spikesActive >= 2, `expected erupting basalt spikes, got ${cleaveS.spikesActive}`);
  assert.equal(beamS.beamActive, true, `expected sweeping annihilation beam active`);
  assert(leapS.y > 4, `expected Titan leaping high in air, got y=${leapS.y}`);
  assert(volleyS.meteorsActive >= 2, `expected floating/flying meteors, got ${volleyS.meteorsActive}`);
  assert.equal(gravK.kneel, 1, `expected Gravity Magic to force Titan to kneel`);
  assert(gravK.hp < gravK.maxHp, `expected Gravity Magic to damage Titan`);
  assert(hakiSt.hp < gravK.hp, `expected Haki to damage Titan further`);
  assert.equal(defS.phase, 'defeated');
  assert.equal(defS.defeatCount, 1);
  assert.equal(rearmS.phase, 'idle');
  assert.equal(rstS.phase, 'idle');
  assert(frames.every((f) => f.errors.length === 0), `runtime errors`);
  assert.equal(errors.length, 0, `page errors: ${errors.join('; ')}`);
  await page.close();

  // ---- Part 2: Offline Audio Verification (All 10 Altar/Titan Cues) ----
  const apage = await browser.newPage({ viewport: { width: 960, height: 540 } });
  const aErrors = [];
  apage.on('pageerror', (e) => aErrors.push(e.message));
  await apage.goto(`http://127.0.0.1:${port}/?sandbox&capture&slow&sound=12`);
  await apage.waitForFunction(() => window.lab?.ready, null, { timeout: 90000 });

  const { peak, events, audit } = await apage.evaluate(async () => {
    const render = lab.post.render;
    const events = [];
    const cue = lab.sound.cue;
    lab.sound.cue = (name, o) => {
      if (name.startsWith('altar')) events.push(name);
      return cue(name, o);
    };
    lab.post.render = () => {};
    try {
      lab.tourTown(1);
      lab.altar.interact();
      for (let i = 0; i < 60; i++) await lab.stepSound(0.05);
      // Cleave + spikes
      lab.altar.triggerAttack('cleave');
      for (let i = 0; i < 24; i++) await lab.stepSound(0.05);
      // Leap
      lab.altar.triggerAttack('leap');
      for (let i = 0; i < 24; i++) await lab.stepSound(0.05);
      // Beam charge + fire
      lab.altar.triggerAttack('beam');
      for (let i = 0; i < 30; i++) await lab.stepSound(0.05);
      // Volley
      lab.altar.triggerAttack('volley');
      for (let i = 0; i < 22; i++) await lab.stepSound(0.05);
      // Kneel & Defeat
      lab.altar.damage(250, null, 2.5, 'gravity');
      for (let i = 0; i < 8; i++) await lab.stepSound(0.05);
      lab.altar.damage(9999, null, 4, 'fire');
      for (let i = 0; i < 20; i++) await lab.stepSound(0.05);
      const audit = lab.sound.audit();
      const fin = await lab.sound.finish();
      return { peak: fin.peak, events, audit };
    } finally {
      lab.post.render = render;
    }
  });
  console.log('ALTAR V2 AUDIO:', { peak: +peak.toFixed(4), uniqueEvents: [...new Set(events)], audit, aErrors });
  fs.writeFileSync(`${dir}audio-report.json`, JSON.stringify({ peak: +peak.toFixed(4), uniqueEvents: [...new Set(events)], audit, aErrors }, null, 2));

  assert(peak > 0.2 && peak < 0.999, `expected 0.2 < peak < 0.999, got ${peak}`);
  assert.equal(audit.badCount, 0);
  assert.equal(audit.nan, 0);
  assert.equal(aErrors.length, 0);
  for (const ev of ['altarPillar', 'altarSummon', 'altarSlam', 'altarSpike', 'altarLeap', 'altarBeamCharge', 'altarBeamFire', 'altarVolley', 'altarKneel', 'altarDie']) {
    assert(events.includes(ev), `missing ${ev}`);
  }
} finally {
  await browser.close();
}
