import { chromium } from 'playwright-core';
import fs from 'node:fs';
import assert from 'node:assert/strict';

const port = process.argv[2] || 5551;
const dir = 'AI_HANDOFF/evidence/railgun-map/';
fs.mkdirSync(dir, { recursive: true });

const browser = await chromium.launch({
  executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  args: ['--enable-unsafe-swiftshader'],
});

try {
  // ---- Part 1: Visual, Piercing Destruction & Expanded Map Probe ----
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
    // Select 32nd spell: Railgun
    const idx = lab.spells.keys().indexOf('railgun');
    lab.spells.select(idx);
  });

  const stepBatch = async (name, steps, actionFn = null, snapShot = false) => {
    const state = await page.evaluate(
      ([steps, fnStr]) => {
        const { spells: s, post, ruin } = lab;
        const render = post.render;
        if (fnStr) new Function('s', 'lab', fnStr)(s, lab);
        try {
          post.render = () => {};
          if (steps > 1) lab.step(0.05, steps - 1);
        } finally {
          post.render = render;
        }
        lab.step(0.05);
        return {
          name: '',
          ...s.__railgun,
          broken: ruin?.broken ?? 0,
          edge: lab.world?.edge ?? 0,
          errors: [...lab.errors],
        };
      },
      [steps, actionFn],
    );
    state.name = name;
    frames.push(state);
    console.log(name, state.phase, 'chg=' + state.charge, 'beam=' + state.beamVisible, 'broken=' + state.broken, 'edge=' + state.edge);
    if (snapShot) await page.screenshot({ path: `${dir}${name}.jpg`, quality: 92 });
    return state;
  };

  // 1. Inspect new expanded NW Landmark: 苍穹斗兽场 (Stop #2 -> tourTown(2))
  const colosseumView = await stepBatch('colosseum_view', 4, `lab.tourTown(2);`, true);

  // 2. Aim at the right Colosseum archway pier & fire Right-Click Electromagnetic Lance!
  const lanceShot = await stepBatch('railgun_lance', 2, `lab.walker.yaw -= 0.24; lab.walker.pitch = -0.14; s.pressRight();`, true);
  await stepBatch('railgun_lance_after', 14, `s.releaseRight();`);

  // 3. Jump to new expanded SE Landmark: 奥术高塔 (Stop #3 -> tourTown(1) from stop #2)
  const spireIntact = await stepBatch('spire_intact', 4, `lab.reset(); lab.tourTown(1); s.select(s.keys().indexOf('railgun'));`, true);

  // 4. Charge Iconic Coin Railgun (coin flip + 3 accelerator rings + sightline!)
  const railCharge = await stepBatch('railgun_charge', 16, `s.press();`, true);

  // 5. Release FULL OVERDRIVE Railgun: capture BOTH anime impact frame (2 steps) AND blazing volumetric Mach-3 beam (5 steps)!
  await stepBatch('railgun_impact_frame', 2, `s.release();`, true);
  const railFire = await stepBatch('railgun_fire', 4, ``, true);
  const spireCollapsed = await stepBatch('spire_demolished', 26, ``, true);

  // 6. Test First-Person Coin Charge + Fire view
  const fpCharge = await stepBatch(
    'railgun_fp_charge',
    12,
    `lab.reset(); lab.third = false; s.select(s.keys().indexOf('railgun')); s.press();`,
    true,
  );
  const fpFire = await stepBatch('railgun_fp_fire', 5, `s.release();`, true);

  // 7. Regression test: release full Railgun / Lance then IMMEDIATELY quick-switch to another spell -> must NOT freeze in mid-air!
  await stepBatch('quick_switch_charge', 14, `lab.reset(); s.select(s.keys().indexOf('railgun')); s.press();`);
  await stepBatch('quick_switch_release_and_swap', 2, `s.release(); s.select(0);`);
  const quickSwitchDone = await stepBatch('quick_switch_cleared', 30, ``);

  const rstS = await stepBatch('final_reset', 4, `lab.reset();`);

  fs.writeFileSync(`${dir}report.json`, JSON.stringify({ frames, errors }, null, 2));

  assert.equal(colosseumView.edge, 184, `expected expanded meadow edge=184, got ${colosseumView.edge}`);
  assert.equal(lanceShot.phase, 'lance');
  assert.equal(lanceShot.beamVisible, true);
  assert(lanceShot.broken > 0, `expected right-click lance to break Colosseum stonework`);
  assert.equal(railCharge.phase, 'charge');
  assert(railCharge.charge > 0.5, `expected Railgun charge > 0.5, got ${railCharge.charge}`);
  assert.equal(railFire.phase, 'fire');
  assert.equal(railFire.fullShot, true);
  assert.equal(railFire.beamVisible, true);
  assert(spireCollapsed.broken > 20, `expected full Railgun to demolish Arcane Spire, broken=${spireCollapsed.broken}`);
  assert.equal(fpCharge.phase, 'charge');
  assert.equal(fpFire.phase, 'fire');
  assert.equal(quickSwitchDone.phase, 'idle', `expected quick-switched Railgun to finish cleanly, got ${quickSwitchDone.phase}`);
  assert.equal(quickSwitchDone.beamVisible, false, `expected quick-switched Railgun beam hidden`);
  assert.equal(rstS.phase, 'idle');
  assert(frames.every((f) => f.errors.length === 0), `runtime errors`);
  assert.equal(errors.length, 0, `page errors: ${errors.join('; ')}`);
  await page.close();

  // ---- Part 2: Offline Audio Verification (All 4 Railgun Cues) ----
  const apage = await browser.newPage({ viewport: { width: 960, height: 540 } });
  const aErrors = [];
  apage.on('pageerror', (e) => aErrors.push(e.message));
  await apage.goto(`http://127.0.0.1:${port}/?sandbox&capture&slow&sound=7`);
  await apage.waitForFunction(() => window.lab?.ready, null, { timeout: 90000 });

  const { peak, events, audit } = await apage.evaluate(async () => {
    const render = lab.post.render;
    const events = [];
    const cue = lab.sound.cue;
    lab.sound.cue = (name, o) => {
      if (name.startsWith('railgun')) events.push(name);
      return cue(name, o);
    };
    lab.post.render = () => {};
    try {
      const s = lab.spells;
      s.select(s.keys().indexOf('railgun'));
      s.press();
      for (let i = 0; i < 18; i++) await lab.stepSound(0.05);
      s.release();
      for (let i = 0; i < 36; i++) await lab.stepSound(0.05);
      s.pressRight();
      for (let i = 0; i < 4; i++) await lab.stepSound(0.05);
      s.releaseRight();
      for (let i = 0; i < 20; i++) await lab.stepSound(0.05);
      const audit = lab.sound.audit();
      const fin = await lab.sound.finish();
      return { peak: fin.peak, events, audit };
    } finally {
      lab.post.render = render;
    }
  });
  console.log('RAILGUN AUDIO:', { peak: +peak.toFixed(4), uniqueEvents: [...new Set(events)], audit, aErrors });
  fs.writeFileSync(`${dir}audio-report.json`, JSON.stringify({ peak: +peak.toFixed(4), uniqueEvents: [...new Set(events)], audit, aErrors }, null, 2));

  assert(peak > 0.2 && peak < 0.999, `expected 0.2 < peak < 0.999, got ${peak}`);
  assert.equal(audit.badCount, 0);
  assert.equal(audit.nan, 0);
  assert.equal(aErrors.length, 0);
  for (const ev of ['railgunCoin', 'railgunCharge', 'railgunFire', 'railgunLance']) {
    assert(events.includes(ev), `missing ${ev}`);
  }
} finally {
  await browser.close();
}
