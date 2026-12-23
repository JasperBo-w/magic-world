import { chromium } from 'playwright-core';
import fs from 'node:fs';
import assert from 'node:assert/strict';

const mode = process.argv[2] || 'default';
const port = process.argv[3] || 5551;
const dir = `AI_HANDOFF/evidence/haki/${mode}/`;
fs.mkdirSync(dir, { recursive: true });

const browser = await chromium.launch({
  executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  args: ['--enable-unsafe-swiftshader'],
});

try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  const frames = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error' && /shader|GL_INVALID|Error/i.test(m.text())) errors.push(m.text());
  });

  await page.goto(`http://127.0.0.1:${port}/?sandbox&capture&slow`);
  await page.waitForFunction(() => window.lab?.ready, null, { timeout: 90000 });

  if (mode === 'night') await page.evaluate(() => lab.setNight(true, true));
  await page.evaluate((isThird) => {
    lab.third = isThird;
    // Stand facing the market/tavern buildings for dramatic slow-walk & sky-split verification
    lab.teleport(-18, 36, -22, 48);
    lab.spells.select(lab.spells.keys().indexOf('haki'));
  }, mode === 'third');

  const stepBatch = async (name, steps, actionFn = null, snapShot = false) => {
    const state = await page.evaluate(
      ([steps, fnStr]) => {
        const { spells: s, post } = lab;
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
          ...s.__haki,
          selected: s.selected,
          walkerSpeed: +Math.hypot(lab.walker.vel.x, lab.walker.vel.z).toFixed(2),
          feetX: +lab.walker.feet.x.toFixed(2),
          feetZ: +lab.walker.feet.z.toFixed(2),
          broken: lab.ruin?.broken ?? 0,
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
      'beats=' + state.beatCount,
      'spd=' + state.walkerSpeed,
      'bolts=' + state.boltsLive,
      'rift=' + state.skyRift,
      'broken=' + state.broken,
    );
    if (snapShot) {
      await page.screenshot({ path: `${dir}${name}.jpg`, quality: 92 });
    }
    return state;
  };

  // Flow 1: First Left-Click -> Continuous Rhythmic Slow-Walk (霸王漫步)
  const w0 = await stepBatch('walk_start', 3, 's.press();', true);
  // Release mouse button & let character slow-walk across ~2.2s (triggers 2 more rhythmic beats)
  const wMid = await stepBatch('walk_beat', 22, 's.release();', true);
  const w2 = await stepBatch('walk_beat2', 24, '', false);

  const walkedDist = Math.hypot(w2.feetX - w0.feetX, w2.feetZ - w0.feetZ);
  console.log('walkedDist=' + walkedDist.toFixed(2) + 'm');

  // Flow 2: Second Left-Click -> Finale Sky-Split Release (终结大解放 · 黑红裂天)
  const impF = await stepBatch('impact_frame', 2, 's.press();', true);
  const fin1 = await stepBatch('finale_burst', 5, 's.release();', true);
  const fin2 = await stepBatch('finale_wave', 7, '', true);
  // Look up briefly to inspect the overhead split crimson storm clouds
  const sky = await stepBatch('sky_rift', 4, 'lab.walker.pitch = -0.68;', true);
  const aft1 = await stepBatch('after_finale', 54, 'lab.walker.pitch = 0.02;', true);

  // Flow 3: Reset -> Right-click Conqueror's Coating Directional Blast (霸缠 · 隔空轰击)
  await stepBatch('reset1', 6, 'lab.reset();');
  await page.evaluate((isThird) => {
    lab.third = isThird;
    lab.teleport(-18, 36, -22, 48);
    lab.spells.select(lab.spells.keys().indexOf('haki'));
  }, mode === 'third');
  const clCh = await stepBatch('clash_charge', 14, 's.pressRight();', true);
  const clFire = await stepBatch('clash_fire', 5, 's.releaseRight();', true);
  const clBoom = await stepBatch('clash_boom', 8, '', true);
  const aft2 = await stepBatch('after_clash', 30, '');

  // Flow 4: Toggle Walk -> Spell Switch Cancel -> Reset cleanup
  await stepBatch('switch_walk', 4, 's.press();');
  const swCancel = await stepBatch('switch_cancel', 2, 's.release(); s.select(0);');
  const finalReset = await stepBatch('final_reset', 2, 'lab.reset();');

  fs.writeFileSync(`${dir}report.json`, JSON.stringify({ mode, walkedDist: +walkedDist.toFixed(2), frames, errors }, null, 2));

  assert.equal(w0.phase, 'walk');
  assert.equal(w0.walking, true);
  assert(w0.boltsLive > 0, `expected bolts during walk_start, got ${w0.boltsLive}`);
  assert.equal(wMid.phase, 'walk');
  assert(w2.beatCount >= 3, `expected >= 3 rhythmic beats during slow-walk, got ${w2.beatCount}`);
  assert(wMid.walkerSpeed > 0.8 && wMid.walkerSpeed < 2.2, `expected slow-walk speed ~1.4 m/s, got ${wMid.walkerSpeed}`);
  assert(walkedDist > 1.5, `expected character to slow-walk forward > 1.5m, got ${walkedDist.toFixed(2)}m`);
  assert(fin1.phase === 'finale' || fin2.phase === 'finale', `expected finale phase after second click`);
  assert.equal(fin2.skyRift, true, `expected skyRift visible during finale`);
  assert(fin2.boltsLive > 0, `expected bolts during finale, got ${fin2.boltsLive}`);
  assert.equal(aft1.phase, 'idle');
  assert.equal(aft1.walking, false);
  assert.equal(clCh.phase, 'clashCharge');
  assert.equal(clFire.phase, 'clashFire');
  assert.equal(aft2.phase, 'idle');
  assert.equal(swCancel.phase, 'idle');
  assert.equal(finalReset.phase, 'idle');
  assert.equal(finalReset.boltsLive, 0);
  assert(frames.every((f) => f.errors.length === 0), `runtime frame errors: ${JSON.stringify(frames.map((f) => f.errors))}`);
  assert.equal(errors.length, 0, `page/console errors: ${errors.join('; ')}`);
} finally {
  await browser.close();
}
